"""Local AutoML: compare sklearn baselines and pick a winner."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC


def run_automl(rows: list[dict[str, Any]], label_key: str = "label") -> dict[str, Any]:
    if len(rows) < 12:
        return {"status": "insufficient_data", "reason": "Need at least 12 labeled rows.", "candidates": []}

    feature_keys = sorted({key for row in rows for key in row.keys() if key != label_key and isinstance(row.get(key), (int, float))})
    if not feature_keys:
        return {"status": "insufficient_data", "reason": "No numeric feature columns found.", "candidates": []}

    x = np.array([[float(row.get(key) or 0) for key in feature_keys] for row in rows], dtype=float)
    y = np.array([str(row.get(label_key)) for row in rows])
    if len(set(y)) < 2:
        return {"status": "insufficient_data", "reason": "Need at least two label classes.", "candidates": []}

    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.25, random_state=42, stratify=y)
    candidates = {
        "logreg": Pipeline([("scaler", StandardScaler()), ("model", LogisticRegression(max_iter=400))]),
        "random_forest": RandomForestClassifier(n_estimators=80, random_state=42),
        "gradient_boosting": GradientBoostingClassifier(random_state=42),
        "linear_svc": Pipeline([("scaler", StandardScaler()), ("model", LinearSVC(max_iter=2000))]),
    }

    results = []
    for name, model in candidates.items():
        model.fit(x_train, y_train)
        pred = model.predict(x_test)
        results.append(
            {
                "name": name,
                "accuracy": round(float(accuracy_score(y_test, pred)), 4),
                "f1": round(float(f1_score(y_test, pred, average="weighted")), 4),
            }
        )
    results.sort(key=lambda item: (item["f1"], item["accuracy"]), reverse=True)
    winner = results[0]
    return {
        "status": "ready",
        "features": feature_keys,
        "candidates": results,
        "winner": winner["name"],
        "metrics": {"accuracy": winner["accuracy"], "f1": winner["f1"]},
        "rows": len(rows),
    }
