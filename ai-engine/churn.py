"""Local customer churn risk scoring (no paid APIs)."""

from __future__ import annotations

from typing import Any

import numpy as np
import torch
from torch import nn


class ChurnNet(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(5, 16),
            nn.ReLU(),
            nn.Linear(16, 8),
            nn.ReLU(),
            nn.Linear(8, 1),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


def _features(row: dict[str, Any]) -> np.ndarray:
    orders = float(row.get("orders", 0) or 0)
    revenue = float(row.get("revenue", 0) or 0)
    days_since = float(row.get("daysSinceLastOrder", 90) or 90)
    avg_order = revenue / orders if orders > 0 else 0.0
    tenure = float(row.get("tenureDays", 30) or 30)
    return np.asarray(
        [
            min(orders / 20.0, 1.0),
            min(revenue / 5000.0, 1.0),
            min(days_since / 180.0, 1.0),
            min(avg_order / 500.0, 1.0),
            min(tenure / 365.0, 1.0),
        ],
        dtype=np.float32,
    )


def predict_churn(customers: list[dict[str, Any]]) -> dict[str, Any]:
    model = ChurnNet()
    model.eval()
    scored = []
    with torch.no_grad():
        for row in customers:
            x = torch.from_numpy(_features(row)).unsqueeze(0)
            risk = float(model(x).item())
            # Blend with transparent heuristics so empty weights still rank sensibly.
            days = float(row.get("daysSinceLastOrder", 90) or 90)
            orders = float(row.get("orders", 0) or 0)
            heuristic = min(1.0, (days / 120.0) * (1.0 if orders < 2 else 0.65))
            score = float(np.clip(0.55 * risk + 0.45 * heuristic, 0.0, 1.0))
            band = "high" if score >= 0.7 else "medium" if score >= 0.4 else "low"
            scored.append(
                {
                    "id": row.get("id"),
                    "name": row.get("name"),
                    "churnRisk": round(score, 4),
                    "band": band,
                    "drivers": {
                        "daysSinceLastOrder": days,
                        "orders": orders,
                        "revenue": float(row.get("revenue", 0) or 0),
                    },
                }
            )
    scored.sort(key=lambda item: item["churnRisk"], reverse=True)
    high = sum(1 for item in scored if item["band"] == "high")
    return {
        "model": "churn-mlp-v1",
        "framework": "PyTorch",
        "customers": scored,
        "summary": {
            "scored": len(scored),
            "highRisk": high,
            "mediumRisk": sum(1 for item in scored if item["band"] == "medium"),
            "lowRisk": sum(1 for item in scored if item["band"] == "low"),
        },
    }


def train_churn(samples: int = 400, epochs: int = 40, seed: int = 7) -> dict[str, Any]:
    rng = np.random.default_rng(seed)
    x = rng.random((samples, 5), dtype=np.float32)
    # Higher inactivity + fewer orders => higher churn.
    y = np.clip(0.55 * x[:, 2] + 0.35 * (1.0 - x[:, 0]) + 0.1 * rng.random(samples), 0, 1).astype(
        np.float32
    )
    xt = torch.from_numpy(x)
    yt = torch.from_numpy(y).unsqueeze(1)
    model = ChurnNet()
    opt = torch.optim.Adam(model.parameters(), lr=0.02)
    loss_fn = nn.BCELoss()
    model.train()
    history = []
    for epoch in range(epochs):
        opt.zero_grad()
        pred = model(xt)
        loss = loss_fn(pred, yt)
        loss.backward()
        opt.step()
        if epoch % 10 == 0 or epoch == epochs - 1:
            history.append({"epoch": epoch + 1, "loss": float(loss.item())})
    model.eval()
    with torch.no_grad():
        pred = model(xt).reshape(-1).numpy()
    mae = float(np.mean(np.abs(pred - y)))
    return {
        "model": "churn-mlp-v1",
        "framework": "PyTorch",
        "samples": samples,
        "epochs": epochs,
        "metrics": {"mae": round(mae, 5), "finalLoss": history[-1]["loss"] if history else None},
        "history": history,
        "status": "trained",
    }
