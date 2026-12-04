"""Local commerce insights. No published accuracy claims."""

from __future__ import annotations

import numpy as np


def demand_forecast(values: list[float], horizon: int = 7) -> dict:
    series = np.asarray(values, dtype=np.float64)
    if series.size < 3:
        return {
            "status": "insufficient_data",
            "method": "ordinary_least_squares",
            "library": "numpy",
            "note": "At least 3 historical points are required. No accuracy metric is reported.",
            "history": values,
            "forecast": [],
        }
    x = np.arange(series.size, dtype=np.float64)
    slope, intercept = np.polyfit(x, series, 1)
    future_x = np.arange(series.size, series.size + horizon, dtype=np.float64)
    forecast = np.maximum(0, slope * future_x + intercept)
    return {
        "status": "ok",
        "method": "ordinary_least_squares",
        "library": "numpy",
        "note": "Linear trend fitted to the supplied series. This is not a validated accuracy score.",
        "slope": float(slope),
        "history": [float(v) for v in series],
        "forecast": [round(float(v), 4) for v in forecast],
    }


def customer_segments(points: list[list[float]], clusters: int = 2) -> dict:
    matrix = np.asarray(points, dtype=np.float64)
    if matrix.ndim != 2 or matrix.shape[0] < clusters or matrix.shape[1] < 1:
        return {
            "status": "insufficient_data",
            "method": "kmeans",
            "library": "numpy",
            "note": "Not enough customer feature rows to form segments.",
            "labels": [],
        }
    rng = np.random.default_rng(7)
    centroids = matrix[rng.choice(matrix.shape[0], size=clusters, replace=False)]
    labels = np.zeros(matrix.shape[0], dtype=int)
    for _ in range(12):
        distances = ((matrix[:, None, :] - centroids[None, :, :]) ** 2).sum(axis=2)
        labels = distances.argmin(axis=1)
        for index in range(clusters):
            members = matrix[labels == index]
            if len(members):
                centroids[index] = members.mean(axis=0)
    counts = [int((labels == index).sum()) for index in range(clusters)]
    return {
        "status": "ok",
        "method": "kmeans",
        "library": "numpy",
        "note": "Segments are computed from order count and spend. No silhouette or accuracy score is published.",
        "labels": [int(label) for label in labels],
        "counts": counts,
    }


def sales_anomalies(values: list[float], z_threshold: float = 2.5) -> dict:
    series = np.asarray(values, dtype=np.float64)
    if series.size < 5:
        return {
            "status": "insufficient_data",
            "method": "zscore",
            "library": "numpy",
            "note": "At least 5 points are required. No anomaly precision is reported.",
            "indexes": [],
        }
    std = float(series.std())
    if std == 0:
        return {
            "status": "ok",
            "method": "zscore",
            "library": "numpy",
            "note": "Series has no variance, so no points are flagged.",
            "indexes": [],
            "zScores": [0.0] * int(series.size),
        }
    zscores = (series - series.mean()) / std
    indexes = [int(i) for i, score in enumerate(zscores) if abs(float(score)) >= z_threshold]
    return {
        "status": "ok",
        "method": "zscore",
        "library": "numpy",
        "threshold": z_threshold,
        "note": "Points beyond the z-score threshold are flagged. This is not a measured detection rate.",
        "indexes": indexes,
        "zScores": [round(float(score), 4) for score in zscores],
    }
