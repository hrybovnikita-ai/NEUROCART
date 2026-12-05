"""Local commerce insights. No published accuracy claims."""

from __future__ import annotations

import numpy as np

try:
    from sklearn.cluster import KMeans
    from sklearn.ensemble import IsolationForest
    from sklearn.metrics import silhouette_score

    SKLEARN_AVAILABLE = True
except ImportError:  # pragma: no cover - optional in minimal envs
    SKLEARN_AVAILABLE = False


def _kmeans_plus_plus(matrix: np.ndarray, clusters: int, rng: np.random.Generator) -> np.ndarray:
    centroids = np.empty((clusters, matrix.shape[1]), dtype=np.float64)
    first = int(rng.integers(0, matrix.shape[0]))
    centroids[0] = matrix[first]
    for index in range(1, clusters):
        distances = ((matrix[:, None, :] - centroids[:index][None, :, :]) ** 2).sum(axis=2).min(axis=1)
        total = float(distances.sum())
        if total <= 0:
            centroids[index] = matrix[int(rng.integers(0, matrix.shape[0]))]
            continue
        choice = rng.choice(matrix.shape[0], p=distances / total)
        centroids[index] = matrix[int(choice)]
    return centroids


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
    trend = np.maximum(0, slope * future_x + intercept)
    method = "ordinary_least_squares"
    forecast = trend
    if series.size >= 4:
        alpha = 0.35
        level = float(series[0])
        for value in series[1:]:
            level = alpha * float(value) + (1 - alpha) * level
        smoothed = np.array(
            [max(0.0, level + slope * offset) for offset in range(1, horizon + 1)],
            dtype=np.float64,
        )
        forecast = np.maximum(0, 0.6 * trend + 0.4 * smoothed)
        method = "ols_exponential_blend"
    payload = {
        "status": "ok",
        "method": method,
        "library": "numpy",
        "note": "Trend and optional smoothing fitted to the supplied series. Interval width uses in-sample residuals.",
        "slope": float(slope),
        "history": [float(v) for v in series],
        "forecast": [round(float(v), 4) for v in forecast],
    }
    if series.size >= 5:
        fitted = slope * x + intercept
        residuals = series - fitted
        rmse = float(np.sqrt(np.mean(residuals**2)))
        payload["rmse"] = round(rmse, 4)
        payload["confidence"] = {
            "level": "interval_80",
            "score": round(float(np.clip(1.0 - rmse / max(float(series.mean()), 1.0), 0.2, 0.95)) * 100, 2),
            "low": [round(max(0.0, value - 1.28 * rmse), 4) for value in forecast],
            "high": [round(value + 1.28 * rmse, 4) for value in forecast],
        }
    return payload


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

    if SKLEARN_AVAILABLE and matrix.shape[0] >= max(clusters * 2, 4):
        model = KMeans(n_clusters=clusters, n_init=10, random_state=7)
        labels = model.fit_predict(matrix)
        counts = [int((labels == index).sum()) for index in range(clusters)]
        silhouette = None
        if matrix.shape[0] > clusters:
            silhouette = float(silhouette_score(matrix, labels))
        payload = {
            "status": "ok",
            "method": "sklearn_kmeans",
            "library": "scikit-learn",
            "note": "Segments are computed from order count and spend.",
            "labels": [int(label) for label in labels],
            "counts": counts,
        }
        if silhouette is not None and np.isfinite(silhouette):
            payload["confidence"] = {
                "metric": "silhouette",
                "score": round(max(0.0, silhouette) * 100, 2),
            }
        return payload

    rng = np.random.default_rng(7)
    centroids = _kmeans_plus_plus(matrix, clusters, rng)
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
        "note": "Segments are computed from order count and spend. Silhouette is unavailable without scikit-learn.",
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
    payload = {
        "status": "ok",
        "method": "zscore",
        "library": "numpy",
        "threshold": z_threshold,
        "note": "Points beyond the z-score threshold are flagged.",
        "indexes": indexes,
        "zScores": [round(float(score), 4) for score in zscores],
    }
    if SKLEARN_AVAILABLE and series.size >= 8:
        detector = IsolationForest(contamination="auto", random_state=7)
        labels = detector.fit_predict(series.reshape(-1, 1))
        iso_indexes = [int(i) for i, label in enumerate(labels) if label == -1]
        payload["isolationForest"] = {
            "library": "scikit-learn",
            "indexes": iso_indexes,
            "confidence": round(
                float(np.clip(1.0 - len(iso_indexes) / series.size, 0.4, 0.95)) * 100,
                2,
            ),
        }
    return payload