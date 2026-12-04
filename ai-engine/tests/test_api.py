import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

import models.visual_search as visual_search
from main import app


class AIEngineApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)
        self.client.__enter__()

    def tearDown(self) -> None:
        self.client.__exit__(None, None, None)

    def test_recommendations_score_database_products_with_local_weights(self) -> None:
        response = self.client.post(
            "/recommendations",
            json={
                "products": [
                    {"id": "p-1", "name": "Low demand", "features": [0.1, 0.1, 0.1, 0.1]},
                    {"id": "p-2", "name": "High demand", "features": [0.9, 0.9, 0.9, 0.9]},
                ]
            },
        )

        self.assertEqual(response.status_code, 200)
        results = response.json()
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0]["id"], "p-2")
        self.assertEqual(results[1]["id"], "p-1")
        self.assertGreater(results[0]["score"], results[1]["score"])

    def test_recommendations_reject_invalid_features(self) -> None:
        response = self.client.post(
            "/recommendations",
            json={
                "products": [
                    {"id": "p-1", "name": "Invalid", "features": [0.1, 0.2, 1.1, 0.4]}
                ]
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_visual_search_returns_ranked_local_image_matches(self) -> None:
        with tempfile.TemporaryDirectory() as dataset:
            dataset_path = Path(dataset)
            query = Image.new("RGB", (32, 32), color=(180, 30, 20))
            query.save(dataset_path / "red-shirt.png")
            Image.new("RGB", (32, 32), color=(20, 30, 180)).save(
                dataset_path / "blue-shirt.png"
            )
            query_bytes = io.BytesIO()
            query.save(query_bytes, format="PNG")

            model = visual_search.VisualSearchNetwork(pretrained=False)
            with (
                patch.object(visual_search, "DATASET_DIR", dataset_path),
                patch.object(visual_search, "get_visual_search_model", return_value=model),
            ):
                response = self.client.post(
                    "/visual-search",
                    files={"image": ("query.png", query_bytes.getvalue(), "image/png")},
                )

        self.assertEqual(response.status_code, 200, response.text)
        results = response.json()["results"]
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0]["product"], "red-shirt")
        self.assertGreater(results[0]["similarity"], results[1]["similarity"])

    def test_visual_search_reports_missing_local_catalog_images(self) -> None:
        with tempfile.TemporaryDirectory() as dataset:
            query = io.BytesIO()
            Image.new("RGB", (8, 8), color=(0, 0, 0)).save(query, format="PNG")
            with patch.object(visual_search, "DATASET_DIR", Path(dataset)):
                response = self.client.post(
                    "/visual-search",
                    files={"image": ("query.png", query.getvalue(), "image/png")},
                )

        self.assertEqual(response.status_code, 400)
        self.assertIn("dataset is empty", response.json()["detail"])

    def test_health_reports_local_engine_and_model_readiness(self) -> None:
        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["models"]["recommendations"], "ready")
        self.assertIn(
            body["models"]["visualSearch"],
            {"ready", "weights-download-on-first-use"},
        )

    def test_forecast_requires_history_and_does_not_claim_accuracy(self) -> None:
        short = self.client.post("/insights/forecast", json={"values": [1, 2]})
        self.assertEqual(short.status_code, 200)
        self.assertEqual(short.json()["status"], "insufficient_data")

        ready = self.client.post("/insights/forecast", json={"values": [1, 2, 3, 4], "horizon": 2})
        body = ready.json()
        self.assertEqual(ready.status_code, 200)
        self.assertEqual(body["status"], "ok")
        self.assertEqual(len(body["forecast"]), 2)
        self.assertIn("not a validated accuracy", body["note"])


if __name__ == "__main__":
    unittest.main()
