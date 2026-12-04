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
            weights_only=True
        )
    )

    model.eval()

    return model


def predict(model, products):

    results = []

    with torch.inference_mode():

        for product in products:

            features = torch.tensor(
                [product["features"]],
                dtype=torch.float32
            )

            score = model(features).item()

            result = {
                "product": product["name"],
                "score": round(score * 100, 2)
            }
            if "id" in product:
                result["id"] = product["id"]
            results.append(result)

    return sorted(
        results,
        key=lambda item: item["score"],
        reverse=True
    )


if __name__ == "__main__":

    model = load_model()

    products = [
        {
            "name": "Nike Air Max",
            "features": [0.95, 0.90, 0.80, 0.85]
        },
        {
            "name": "Adidas Ultraboost",
            "features": [0.85, 0.75, 0.90, 0.80]
        },
        {
            "name": "MacBook Pro",
            "features": [0.20, 0.70, 0.15, 0.95]
        }
    ]

    results = predict(model, products)

    print(json.dumps(results, indent=4))
