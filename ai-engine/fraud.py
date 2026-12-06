"""Local heuristic + IsolationForest fraud scoring for commerce orders."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.ensemble import IsolationForest


def score_orders(orders: list[dict[str, Any]]) -> dict[str, Any]:
    if not orders:
        return {"status": "ready", "model": "isolation-forest-local", "items": [], "flagged": 0}

    amounts = np.array([float(row.get("amount") or 0) for row in orders], dtype=float)
    quantities = np.array([float(row.get("quantity") or 1) for row in orders], dtype=float)
    hour = np.array([float(row.get("hour") or 12) for row in orders], dtype=float)
    velocity = np.array([float(row.get("ordersLastHour") or 0) for row in orders], dtype=float)
    features = np.column_stack([amounts, quantities, hour, velocity])

    if len(orders) < 8:
        median = float(np.median(amounts)) if len(amounts) else 0.0
        mad = float(np.median(np.abs(amounts - median))) or 1.0
        items = []
        for index, row in enumerate(orders):
            z = abs(amounts[index] - median) / mad
            risk = min(0.99, z / 8)
            items.append(
                {
                    "id": row.get("id") or str(index),
                    "risk": round(float(risk), 4),
                    "label": "review" if risk >= 0.65 else "ok",
                    "reasons": ["amount_outlier"] if risk >= 0.65 else [],
                }
            )
        return {
            "status": "ready",
            "model": "robust-zscore-local",
            "items": items,
            "flagged": sum(1 for item in items if item["label"] == "review"),
        }

    model = IsolationForest(n_estimators=80, contamination=0.08, random_state=42)
    preds = model.fit_predict(features)
    scores = model.decision_function(features)
    # Lower decision_function => more anomalous. Map to 0..1 risk.
    risk_raw = 1 / (1 + np.exp(scores * 3))
    items = []
    for index, row in enumerate(orders):
        risk = float(risk_raw[index])
        reasons = []
        if amounts[index] > float(np.percentile(amounts, 95)):
            reasons.append("high_amount")
        if velocity[index] >= 5:
            reasons.append("high_velocity")
        if hour[index] <= 5 or hour[index] >= 23:
            reasons.append("odd_hour")
        if preds[index] == -1:
            reasons.append("isolation_outlier")
        items.append(
            {
                "id": row.get("id") or str(index),
                "risk": round(risk, 4),
                "label": "review" if preds[index] == -1 or risk >= 0.7 else "ok",
                "reasons": reasons,
            }
        )
    return {
        "status": "ready",
        "model": "isolation-forest-local",
        "items": items,
        "flagged": sum(1 for item in items if item["label"] == "review"),
    }
