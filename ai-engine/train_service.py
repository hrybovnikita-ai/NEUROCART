"""Local recommendation model training and evaluation (no paid APIs)."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Iterable, Sequence

import numpy as np
import torch
from torch import nn, optim

from models.recommendations import RecommendationNetwork

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "weights" / "recommendations.pth"
CHECKPOINT_DIR = BASE_DIR / "weights" / "checkpoints"
MANIFEST_PATH = CHECKPOINT_DIR / "manifest.json"
MAX_CHECKPOINTS = 8


def _synthetic_dataset(samples: int = 600, seed: int = 42):
    rng = np.random.default_rng(seed)
    features = rng.random((samples, 4), dtype=np.float32)
    category, brand, budget, popularity = features.T
    targets = (
        category * 0.40
        + brand * 0.25
        + budget * 0.25
        + popularity * 0.10
        + rng.normal(0, 0.02, size=samples).astype(np.float32)
    )
    targets = np.clip(targets, 0.0, 1.0).astype(np.float32)
    return features, targets


def _from_rows(rows: Sequence[Sequence[float]], seed: int = 42):
    features = np.asarray(rows, dtype=np.float32)
    if features.ndim != 2 or features.shape[1] != 4 or features.shape[0] < 8:
        raise ValueError("Training features must be an Nx4 matrix with at least 8 rows.")
    features = np.clip(features, 0.0, 1.0)
    rng = np.random.default_rng(seed)
    category, brand, budget, popularity = features.T
    targets = (
        category * 0.40
        + brand * 0.25
        + budget * 0.25
        + popularity * 0.10
        + rng.normal(0, 0.015, size=features.shape[0]).astype(np.float32)
    )
    targets = np.clip(targets, 0.0, 1.0).astype(np.float32)
    return features, targets


def _make_dataset(
    samples: int = 600,
    seed: int = 42,
    feature_rows: Iterable[Sequence[float]] | None = None,
):
    if feature_rows is not None:
        rows = [list(row) for row in feature_rows]
        if len(rows) >= 8:
            features, targets = _from_rows(rows, seed=seed)
            source = "catalog"
        else:
            features, targets = _synthetic_dataset(samples=samples, seed=seed)
            source = "synthetic"
    else:
        features, targets = _synthetic_dataset(samples=samples, seed=seed)
        source = "synthetic"
    x = torch.from_numpy(features)
    y = torch.from_numpy(targets).unsqueeze(1)
    return x, y, source


def _load_manifest() -> dict:
    if not MANIFEST_PATH.is_file():
        return {"latestVersion": 0, "checkpoints": []}
    try:
        return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {"latestVersion": 0, "checkpoints": []}


def _write_manifest(manifest: dict) -> None:
    CHECKPOINT_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")


def _persist_checkpoint(
    model: nn.Module,
    *,
    metrics: dict,
    data_source: str,
    sample_count: int,
    epochs: int,
) -> dict[str, str | int]:
    manifest = _load_manifest()
    version = int(manifest.get("latestVersion", 0)) + 1
    checkpoint_name = f"recommendations-v{version}.pth"
    checkpoint_path = CHECKPOINT_DIR / checkpoint_name

    CHECKPOINT_DIR.mkdir(parents=True, exist_ok=True)
    torch.save(model.state_dict(), checkpoint_path)
    torch.save(model.state_dict(), MODEL_PATH)

    entry = {
        "version": version,
        "artifact": checkpoint_name,
        "createdAt": datetime.now(UTC).isoformat(),
        "dataSource": data_source,
        "samples": sample_count,
        "epochs": epochs,
        "metrics": metrics,
    }
    checkpoints = [entry, *(manifest.get("checkpoints") or [])]
    manifest["latestVersion"] = version
    manifest["checkpoints"] = checkpoints[:MAX_CHECKPOINTS]
    _write_manifest(manifest)

    return {
        "version": version,
        "checkpointPath": str(checkpoint_path.relative_to(BASE_DIR)).replace("\\", "/"),
        "artifactPath": str(MODEL_PATH.relative_to(BASE_DIR)).replace("\\", "/"),
    }


def _metrics(y_true: torch.Tensor, y_pred: torch.Tensor) -> dict[str, float]:
    true = y_true.detach().cpu().numpy().reshape(-1)
    pred = y_pred.detach().cpu().numpy().reshape(-1)
    residual = true - pred
    mae = float(np.mean(np.abs(residual)))
    rmse = float(np.sqrt(np.mean(residual**2)))
    ss_res = float(np.sum(residual**2))
    ss_tot = float(np.sum((true - np.mean(true)) ** 2))
    r2 = 0.0 if ss_tot <= 1e-12 else float(1.0 - ss_res / ss_tot)
    return {
        "mae": round(mae, 6),
        "rmse": round(rmse, 6),
        "r2": round(r2, 6),
    }


def train_recommendations(
    epochs: int = 40,
    samples: int = 600,
    feature_rows: Iterable[Sequence[float]] | None = None,
) -> dict:
    torch.manual_seed(42)
    torch.set_num_threads(1)
    model = RecommendationNetwork()
    features, targets, source = _make_dataset(samples=samples, feature_rows=feature_rows)
    sample_count = int(features.shape[0])
    split = max(1, int(sample_count * 0.8))
    if split >= sample_count:
        split = sample_count - 1
    train_x, train_y = features[:split], targets[:split]
    val_x, val_y = features[split:], targets[split:]

    criterion = nn.MSELoss()
    optimizer = optim.Adam(model.parameters(), lr=0.002)
    model.train()
    train_loss = 0.0
    for _ in range(max(1, epochs)):
        optimizer.zero_grad()
        predictions = model(train_x)
        loss = criterion(predictions, train_y)
        loss.backward()
        optimizer.step()
        train_loss = float(loss.item())

    model.eval()
    with torch.inference_mode():
        val_pred = model(val_x)
        validation_loss = float(criterion(val_pred, val_y).item())
        metrics = _metrics(val_y, val_pred)

    persisted = _persist_checkpoint(
        model,
        metrics={
            "trainLoss": round(train_loss, 6),
            "validationLoss": round(validation_loss, 6),
            "mae": metrics["mae"],
            "rmse": metrics["rmse"],
            "r2": metrics["r2"],
        },
        data_source=source,
        sample_count=sample_count,
        epochs=int(epochs),
    )

    return {
        "status": "ok",
        "model": "RecommendationNetwork",
        "artifactPath": persisted["artifactPath"],
        "checkpointPath": persisted["checkpointPath"],
        "version": persisted["version"],
        "dataSource": source,
        "metrics": {
            "trainLoss": round(train_loss, 6),
            "validationLoss": round(validation_loss, 6),
            "mae": metrics["mae"],
            "rmse": metrics["rmse"],
            "r2": metrics["r2"],
            "epochs": int(epochs),
            "samples": sample_count,
            "version": persisted["version"],
        },
    }


def evaluate_recommendations() -> dict:
    if not MODEL_PATH.is_file():
        return {
            "status": "missing_model",
            "note": "Train the recommendation network before evaluation.",
        }
    model = RecommendationNetwork()
    model.load_state_dict(torch.load(MODEL_PATH, map_location="cpu", weights_only=True))
    model.eval()
    features, targets, source = _make_dataset(samples=200, seed=7)
    with torch.inference_mode():
        predictions = model(features)
        metrics = _metrics(targets, predictions)
    return {
        "status": "ok",
        "model": "RecommendationNetwork",
        "dataSource": source,
        "metrics": metrics,
        "note": "Evaluation uses a held-out synthetic feature set generated locally.",
    }
