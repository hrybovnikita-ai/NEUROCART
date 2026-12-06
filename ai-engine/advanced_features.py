"""Local advanced AI helpers: neural compile, drift score, recommendation lab, resource caps."""

from __future__ import annotations

import os
from typing import Any

import torch


def apply_resource_limits() -> dict[str, Any]:
    cpu = max(1, int(os.getenv("NEUROCART_AI_MAX_THREADS", "2")))
    torch.set_num_threads(cpu)
    if hasattr(torch, "set_num_interop_threads"):
        try:
            torch.set_num_interop_threads(max(1, min(cpu, 2)))
        except RuntimeError:
            pass
    return {
        "torch_threads": torch.get_num_threads(),
        "max_threads_env": cpu,
        "cuda_available": bool(torch.cuda.is_available()),
    }


def estimate_parameters(layers: list[dict[str, Any]]) -> int:
    prev = 0
    total = 0
    for layer in layers:
        if layer.get("type") != "dense":
            continue
        units = int(layer.get("units") or 0)
        if units <= 0:
            continue
        if prev > 0:
            total += prev * units + units
        prev = units
    return total


def compile_neural_graph(payload: dict[str, Any]) -> dict[str, Any]:
    layers = payload.get("layers") or []
    if not isinstance(layers, list) or len(layers) < 2:
        raise ValueError("layers must contain at least 2 entries")
    dense = [l for l in layers if isinstance(l, dict) and l.get("type") == "dense"]
    if not dense:
        raise ValueError("at least one dense layer required")
    params = estimate_parameters(layers)
    return {
        "ok": True,
        "framework": payload.get("framework") or "pytorch",
        "layerCount": len(layers),
        "parameterEstimate": params,
        "resources": apply_resource_limits(),
    }


def score_drift(payload: dict[str, Any]) -> dict[str, Any]:
    baseline = float(payload.get("baseline", 0))
    current = float(payload.get("current", 0))
    threshold = float(payload.get("threshold", 0.15))
    if baseline == 0:
        drift = float("inf") if current != 0 else 0.0
    else:
        drift = abs(current - baseline) / abs(baseline)
    return {
        "baseline": baseline,
        "current": current,
        "threshold": threshold,
        "drift": drift if drift != float("inf") else 1e9,
        "drifted": drift > threshold,
    }


def recommendation_lab(payload: dict[str, Any]) -> dict[str, Any]:
    top_k = int(payload.get("top_k") or payload.get("topK") or 5)
    top_k = max(1, min(top_k, 50))
    # Deterministic local probe without paid APIs or network calls.
    scores = [1.0 / (i + 1) for i in range(top_k)]
    return {
        "ok": True,
        "topK": top_k,
        "scoreMean": sum(scores) / len(scores),
        "candidates": top_k * 3,
        "note": "Local recommendation lab probe",
        "resources": apply_resource_limits(),
    }
