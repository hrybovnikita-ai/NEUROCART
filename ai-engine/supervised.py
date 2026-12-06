"""Owner-isolated, reproducible supervised regression; no synthetic labels or pickle."""
from __future__ import annotations

import hashlib
import json
import os
import re
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from torch import nn

REGISTRY = Path(os.getenv("AI_MODEL_REGISTRY", str(Path(__file__).parent / "weights" / "registry")))
TRAIN_LOCK = threading.Lock()


def _network():
    return nn.Sequential(nn.Linear(4, 16), nn.ReLU(), nn.Linear(16, 1), nn.Sigmoid())


def _directory(owner: str, version: str) -> Path:
    if not owner or not re.fullmatch(r"[0-9a-f]{32}", version):
        raise ValueError("Invalid model owner or version.")
    return REGISTRY / hashlib.sha256(owner.encode()).hexdigest() / version


def _matrix(rows):
    frame = pd.DataFrame(rows, columns=["f0", "f1", "f2", "f3"], dtype=float)
    values = frame.to_numpy(dtype=np.float64)
    if len(values) == 0 or np.isinf(values).any():
        raise ValueError("Features must contain finite numbers or null for missing values.")
    return values


def _transform(values, preprocessing):
    values = np.where(np.isnan(values), np.asarray(preprocessing["median"]), values)
    return ((values - preprocessing["mean"]) / preprocessing["scale"]).astype(np.float32)


def _metrics(actual, predicted):
    return {"mae": float(mean_absolute_error(actual, predicted)), "rmse": float(np.sqrt(mean_squared_error(actual, predicted))), "r2": float(r2_score(actual, predicted))}


def train(owner, rows, targets, framework="pytorch", epochs=20, seed=42):
    if not 20 <= len(rows) <= 5000 or len(rows) != len(targets):
        raise ValueError("Supply 20–5000 feature rows with one observed target per row.")
    x = _matrix(rows)
    y = np.asarray(targets, dtype=np.float32)
    if not np.isfinite(y).all() or (y < 0).any() or (y > 1).any():
        raise ValueError("Observed targets must be finite values between 0 and 1.")
    if framework not in {"pytorch", "keras", "sklearn"} or not 1 <= epochs <= 200:
        raise ValueError("Invalid training configuration.")
    indices = np.arange(len(y))
    training, heldout = train_test_split(indices, test_size=0.4, random_state=seed)
    validation, testing = train_test_split(heldout, test_size=0.5, random_state=seed)
    if np.isnan(x[training]).all(axis=0).any():
        raise ValueError("Each feature needs at least one training observation.")
    imputer = SimpleImputer(strategy="median").fit(x[training])
    scaler = StandardScaler().fit(imputer.transform(x[training]))
    preprocessing = {"median": imputer.statistics_.tolist(), "mean": scaler.mean_.tolist(), "scale": scaler.scale_.tolist()}
    normalized = _transform(x, preprocessing)
    version = uuid.uuid4().hex
    directory = _directory(owner, version)
    directory.mkdir(parents=True, exist_ok=False)
    # Only the metadata file makes an artifact discoverable. Never replace an active model.
    with TRAIN_LOCK:
        history = []
        binary = bool(np.isin(y, [0, 1]).all())
        def checkpoint(epoch, values):
            history.append({"epoch": epoch, "loss": float(mean_squared_error(y[training], values[training])), "valLoss": float(mean_squared_error(y[validation], values[validation])), "accuracy": float(np.mean((values[training] >= .5) == y[training])) if binary else None, "valAccuracy": float(np.mean((values[validation] >= .5) == y[validation])) if binary else None})
        torch.manual_seed(seed)
        torch.set_num_threads(2)
        if framework == "pytorch":
            model = _network()
            optimizer = torch.optim.Adam(model.parameters(), lr=0.01)
            for epoch in range(epochs):
                optimizer.zero_grad()
                prediction = model(torch.from_numpy(normalized[training])).flatten()
                loss = nn.functional.mse_loss(prediction, torch.from_numpy(y[training]))
                loss.backward()
                optimizer.step()
                with torch.inference_mode():
                    checkpoint(epoch + 1, model(torch.from_numpy(normalized)).flatten().numpy())
            model.eval()
            with torch.inference_mode():
                predicted = model(torch.from_numpy(normalized)).flatten().numpy()
            artifact = "model.pt"
            torch.save(model.state_dict(), directory / artifact)
        elif framework == "keras":
            os.environ.setdefault("KERAS_BACKEND", "torch")
            import keras
            keras.utils.set_random_seed(seed)
            model = keras.Sequential([keras.layers.Input(shape=(4,)), keras.layers.Dense(16, activation="relu"), keras.layers.Dense(1, activation="sigmoid")])
            model.compile(optimizer=keras.optimizers.Adam(0.01), loss="mse")
            class EpochHistory(keras.callbacks.Callback):
                def on_epoch_end(self, epoch, logs=None):
                    checkpoint(epoch + 1, model.predict(normalized, verbose=0).flatten())
            model.fit(normalized[training], y[training], validation_data=(normalized[validation], y[validation]), epochs=epochs, batch_size=32, verbose=0, callbacks=[EpochHistory()])
            predicted = model.predict(normalized, verbose=0).flatten()
            artifact = "model.keras"
            model.save(directory / artifact)
        else:
            model = Ridge(alpha=1.0).fit(normalized[training], y[training])
            predicted = np.clip(model.predict(normalized), 0, 1)
            checkpoint(1, predicted)
            artifact = "model.json"
            (directory / artifact).write_text(json.dumps({"coef": model.coef_.tolist(), "intercept": float(model.intercept_)}))
    metadata = {
        "version": version, "framework": framework, "createdAt": datetime.now(timezone.utc).isoformat(),
        "featureSchema": ["f0", "f1", "f2", "f3"], "preprocessing": preprocessing,
        "datasetHash": hashlib.sha256(json.dumps({"rows": rows, "targets": targets}, sort_keys=True, allow_nan=False).encode()).hexdigest(),
        "split": {"train": len(training), "validation": len(validation), "test": len(testing)},
        "seed": seed, "epochs": epochs, "targetSource": "provided_observations",
        "metrics": {"validation": _metrics(y[validation], predicted[validation]), "test": _metrics(y[testing], predicted[testing]), "history": history, "accuracyKind": "binary_threshold_0.5" if binary else "not_applicable_regression"},
        "artifact": artifact, "sha256": hashlib.sha256((directory / artifact).read_bytes()).hexdigest(),
        "note": "Held-out random split; use temporal or grouped evaluation before production decisions.",
    }
    temporary = directory / "metadata.tmp"
    temporary.write_text(json.dumps(metadata, allow_nan=False), encoding="utf8")
    temporary.replace(directory / "metadata.json")
    return metadata


def manifest(owner, version):
    path = _directory(owner, version) / "metadata.json"
    if not path.is_file():
        raise FileNotFoundError("Model version not found for this account.")
    return json.loads(path.read_text(encoding="utf8"))


def infer(owner, version, rows):
    metadata = manifest(owner, version)
    directory = _directory(owner, version)
    artifact = metadata["artifact"]
    if artifact not in {"model.pt", "model.keras", "model.json"}:
        raise ValueError("Invalid model artifact.")
    path = directory / artifact
    if hashlib.sha256(path.read_bytes()).hexdigest() != metadata["sha256"]:
        raise ValueError("Model artifact integrity check failed.")
    values = _transform(_matrix(rows), metadata["preprocessing"])
    if metadata["framework"] == "pytorch":
        model = _network()
        model.load_state_dict(torch.load(path, map_location="cpu", weights_only=True))
        model.eval()
        with torch.inference_mode():
            predictions = model(torch.from_numpy(values)).flatten().numpy()
    elif metadata["framework"] == "keras":
        os.environ.setdefault("KERAS_BACKEND", "torch")
        import keras
        model = keras.saving.load_model(path, safe_mode=True, compile=False)
        predictions = model.predict(values, verbose=0).flatten()
    else:
        state = json.loads(path.read_text())
        predictions = np.clip(values @ np.asarray(state["coef"]) + state["intercept"], 0, 1)
    return {"version": version, "framework": metadata["framework"], "predictions": predictions.tolist()}
