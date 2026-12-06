"""Local, bounded dataset preparation and observational commerce forecasting."""
import base64
import csv
import io
import json
import math
import zipfile
from itertools import islice

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge


def prepare_data(content, format, deduplicate=True):
    raw = base64.b64decode(content, validate=True)
    if len(raw) > 600_000:
        raise ValueError("Files must be at most 600 KB.")
    if format == "xlsx":
        import openpyxl
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            entries = archive.infolist()
            if len(entries) > 200 or sum(x.file_size for x in entries) > 10_000_000:
                raise ValueError("Excel archive exceeds the safe expanded size.")
            if any("vbaProject" in x.filename or "externalLinks/" in x.filename for x in entries):
                raise ValueError("Macros and external workbook links are not supported.")
        book = openpyxl.load_workbook(io.BytesIO(raw), read_only=True, data_only=False, keep_links=False)
        try:
            sheet = book.worksheets[0]
            if (sheet.max_column or 0) > 50 or (sheet.max_row or 0) > 5001:
                raise ValueError("Use at most 5000 rows and 50 columns.")
            grid = list(islice(sheet.values, 5002))
            if any(isinstance(v, str) and v.startswith("=") for row in grid for v in row):
                raise ValueError("Replace Excel formulas with values before importing.")
        finally:
            book.close()
    elif format == "csv":
        grid = list(islice(csv.reader(io.StringIO(raw.decode("utf-8-sig")), strict=True), 5002))
    elif format == "json":
        records = json.loads(raw.decode("utf-8-sig"), parse_constant=lambda _: (_ for _ in ()).throw(ValueError("Non-finite JSON value.")))
        if not isinstance(records, list) or not records or not all(isinstance(r, dict) for r in records):
            raise ValueError("JSON must be an array of flat objects.")
        columns = list(dict.fromkeys(k for row in records for k in row))
        grid = [columns] + [[row.get(k) for k in columns] for row in records]
    else:
        raise ValueError("Use CSV, JSON or XLSX.")
    if not 2 <= len(grid) <= 5001:
        raise ValueError("Use 1–5000 data rows with a header row.")
    columns = [str(v).strip() if v is not None else "" for v in grid[0]]
    if not 1 <= len(columns) <= 50 or len(set(columns)) != len(columns) or any(not c or len(c) > 80 or c in {"__proto__", "constructor", "prototype"} for c in columns):
        raise ValueError("Use unique, nonempty column names, at most 50 columns.")
    rows = []
    for row in grid[1:]:
        # Blank CSV lines arrive as [] or a short run of empty cells — keep them so cleaning can drop empties.
        if len(row) == 0 or all(value is None or (isinstance(value, str) and not value.strip()) for value in row):
            rows.append([None] * len(columns))
            continue
        if len(row) != len(columns):
            raise ValueError("Every row must match the header width.")
        cleaned = []
        for value in row:
            if isinstance(value, str):
                value = value.strip() or None
            if value is not None and (not isinstance(value, (str, int, float, bool)) or isinstance(value, str) and len(value) > 2000 or isinstance(value, (int, float)) and not math.isfinite(value)):
                raise ValueError("Cells must be finite numbers, short strings, booleans or null.")
            cleaned.append(value)
        rows.append(cleaned)
    frame = pd.DataFrame(rows, columns=columns)
    original = len(frame)
    empty = int(frame.isna().all(axis=1).sum())
    frame = frame.dropna(how="all")
    duplicates = int(frame.duplicated().sum()) if deduplicate else 0
    if deduplicate:
        frame = frame.drop_duplicates()
    if frame.empty:
        raise ValueError("No nonempty rows remain after cleaning.")
    profiles = []
    for column in columns:
        values = frame[column]
        numeric = pd.to_numeric(values, errors="coerce")
        is_numeric = bool(values.notna().any() and numeric[values.notna()].notna().all() and np.isfinite(numeric.dropna()).all())
        if is_numeric:
            frame[column] = numeric
        profiles.append({"name": column, "numeric": is_numeric, "missing": int(values.isna().sum()), "mean": float(numeric.mean()) if is_numeric else None, "min": float(numeric.min()) if is_numeric else None, "max": float(numeric.max()) if is_numeric else None})
    # JSON round-trip normalizes numpy scalars and missing values.
    return {"columns": columns, "rows": json.loads(frame.to_json(orient="values")), "profiles": profiles, "cleaning": {"originalRows": original, "emptyRowsRemoved": empty, "duplicatesRemoved": duplicates, "trimmed": True}}


def optimize_price(current_price, unit_cost, observations, horizon_days=30):
    if not 0 < current_price <= 1e9 or not 0 <= unit_cost <= 1e9 or not 1 <= horizon_days <= 90:
        raise ValueError("Invalid price, unit cost or forecast horizon.")
    frame = pd.DataFrame(observations, columns=["price", "quantity"])
    if len(frame) < 14 or (frame["price"] <= 0).any() or (frame["quantity"] < 0).any() or not np.isfinite(frame.to_numpy()).all():
        return {"status": "insufficient_history", "reason": "At least 14 daily price and quantity observations are required.", "curve": []}
    if frame["price"].nunique() < 3:
        return {"status": "insufficient_history", "reason": "At least three observed prices are required to estimate price sensitivity.", "curve": []}
    model = Ridge(alpha=0.1).fit(np.log(frame[["price"]]), np.log1p(frame["quantity"]))
    elasticity = float(model.coef_[0])
    if elasticity >= 0:
        return {"status": "insufficient_history", "reason": "Observed sales do not establish negative price sensitivity. Gather more history.", "curve": []}
    # Stay within observed support AND a 20% change from the current price.
    low, high = max(current_price * .8, float(frame.price.min())), min(current_price * 1.2, float(frame.price.max()))
    if low > high:
        return {"status": "insufficient_history", "reason": "Current price is outside observed price support.", "curve": []}
    prices = np.unique(np.round(np.linspace(low, high, 21), 2))
    quantities = np.maximum(0, np.expm1(model.predict(np.log(prices.reshape(-1, 1))))) * horizon_days
    curve = [{"price": float(p), "demand": round(float(q), 2), "revenue": round(float(p*q), 2), "profit": round(float((p-unit_cost)*q), 2)} for p, q in zip(prices, quantities)]
    best = max(curve, key=lambda item: item["profit"])
    return {"status": "ready", "recommendedPrice": best["price"], "expectedProfit": best["profit"], "elasticity": elasticity, "observations": len(frame), "horizonDays": horizon_days, "curve": curve, "reason": "Observational Ridge demand estimate; excludes seasonality, taxes and fees. Validate with a controlled price experiment."}


def inventory_forecast(products, lead_days=7):
    results = []
    for p in products:
        daily = np.asarray(p["daily"], dtype=float)
        rate = float(daily.mean()) if len(daily) else 0
        spread = float(daily.std()) if len(daily) else 0
        enough = len(daily) >= 14 and daily.sum() >= 3
        reorder = math.ceil(rate * lead_days + 1.65 * spread * math.sqrt(lead_days)) if enough else p["threshold"]
        results.append({"id": p["id"], "name": p["name"], "stock": p["stock"], "dailyDemand": round(rate, 3), "daysRemaining": round(p["stock"] / rate, 1) if enough and rate else None, "reorderPoint": max(p["threshold"], reorder), "suggestedOrder": max(0, math.ceil(rate * (lead_days + 14)) - p["stock"]) if enough else max(0, p["threshold"] - p["stock"]), "lowStock": p["stock"] <= max(p["threshold"], reorder), "confidence": "observed_history" if enough else "threshold_only"})
    return {"products": results, "leadDays": lead_days, "method": "Daily demand with 95% normal safety-stock approximation; review seasonal and intermittent demand manually."}
