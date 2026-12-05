"""Inventory intelligence using Pandas and NumPy (local, no paid APIs)."""

from __future__ import annotations

import numpy as np
import pandas as pd


def predict_inventory(
    items: list[dict],
    *,
    horizon_days: int = 14,
    lead_time_days: int = 7,
) -> dict:
    if not items:
        return {
            "status": "insufficient_data",
            "method": "velocity_regression",
            "library": "pandas",
            "note": "Add products with stock to run inventory intelligence.",
            "items": [],
        }

    frame = pd.DataFrame(items)
    for column in ("id", "name", "sku", "stock", "units_sold_30d"):
        if column not in frame.columns:
            raise ValueError(f"Missing inventory field: {column}")

    frame["stock"] = frame["stock"].astype(float).clip(lower=0)
    frame["units_sold_30d"] = frame["units_sold_30d"].astype(float).clip(lower=0)
    frame["daily_velocity"] = frame["units_sold_30d"] / 30.0
    frame["days_until_stockout"] = np.where(
        frame["daily_velocity"] > 0,
        frame["stock"] / frame["daily_velocity"],
        np.inf,
    )
    target_stock = frame["daily_velocity"] * (horizon_days + lead_time_days)
    frame["recommended_reorder"] = np.maximum(
        0,
        np.ceil(target_stock - frame["stock"]),
    ).astype(int)
    frame["risk"] = np.select(
        [
            frame["stock"] <= 0,
            frame["days_until_stockout"] <= lead_time_days,
            frame["days_until_stockout"] <= horizon_days,
        ],
        ["out_of_stock", "critical", "watch"],
        default="stable",
    )

    confidence = 0.55
    if len(frame) >= 3 and frame["units_sold_30d"].sum() > 0:
        variance = float(frame["daily_velocity"].std(ddof=0))
        mean_velocity = float(frame["daily_velocity"].mean())
        if mean_velocity > 0:
            confidence = float(np.clip(1.0 - variance / mean_velocity, 0.35, 0.92))
    confidence = round(confidence * 100, 2)

    payload = []
    for row in frame.itertuples(index=False):
        days = float(row.days_until_stockout)
        payload.append(
            {
                "id": row.id,
                "name": row.name,
                "sku": row.sku,
                "stock": int(row.stock),
                "unitsSold30d": float(row.units_sold_30d),
                "dailyVelocity": round(float(row.daily_velocity), 4),
                "daysUntilStockout": None
                if not np.isfinite(days)
                else round(days, 2),
                "recommendedReorder": int(row.recommended_reorder),
                "risk": str(row.risk),
                "confidence": confidence,
            }
        )

    return {
        "status": "ok",
        "method": "velocity_regression",
        "library": "pandas",
        "horizonDays": horizon_days,
        "leadTimeDays": lead_time_days,
        "note": "Reorder suggestions use trailing 30-day sales velocity. Confidence reflects velocity stability, not forecast accuracy.",
        "confidence": confidence,
        "items": payload,
    }