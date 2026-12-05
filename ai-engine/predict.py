import json
from functools import lru_cache
from pathlib import Path

import torch

from models.recommendations import RecommendationNetwork


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "weights" / "recommendations.pth"


@lru_cache(maxsize=1)
def load_model():
    model = RecommendationNetwork()
    model.load_state_dict(
        torch.load(
            MODEL_PATH,
            map_location="cpu",
            weights_only=True,
        )
    )
    model.eval()
    return model


def _confidence_scores(scores: list[float]) -> list[float]:
    if not scores:
        return []
    if len(scores) == 1:
        return [round(min(100.0, max(15.0, scores[0] * 0.65)), 2)]
    spread = max(scores) - min(scores)
    top_margin = scores[0] - scores[1]
    base = 55.0 if spread <= 0 else float(np_clip((top_margin / spread) * 100, 25.0, 98.0))
    confidences = []
    for index, score in enumerate(scores):
        if index == 0:
            confidences.append(round(base, 2))
            continue
        decay = max(8.0, base - (scores[0] - score) * 0.8)
        confidences.append(round(decay, 2))
    return confidences


def np_clip(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def predict(model, products):
    if not products:
        return []

    with torch.inference_mode():
        features = torch.tensor(
            [product["features"] for product in products],
            dtype=torch.float32,
        )
        scores = model(features).squeeze(-1).tolist()
        if not isinstance(scores, list):
            scores = [scores]

    rounded_scores = [round(float(score) * 100, 2) for score in scores]
    paired = sorted(
        zip(products, rounded_scores, strict=True),
        key=lambda item: item[1],
        reverse=True,
    )
    confidences = _confidence_scores([score for _, score in paired])

    results = []
    for (product, score), confidence in zip(paired, confidences, strict=True):
        result = {
            "product": product["name"],
            "score": score,
            "confidence": confidence,
        }
        if "id" in product:
            result["id"] = product["id"]
        results.append(result)

    return results


if __name__ == "__main__":
    model = load_model()
    products = [
        {"name": "Nike Air Max", "features": [0.95, 0.90, 0.80, 0.85]},
        {"name": "Adidas Ultraboost", "features": [0.85, 0.75, 0.90, 0.80]},
        {"name": "MacBook Pro", "features": [0.20, 0.70, 0.15, 0.95]},
    ]
    print(json.dumps(predict(model, products), indent=4))