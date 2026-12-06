import unittest

from automl import run_automl
from fraud import score_orders
from sentiment import analyze_texts


class FraudTests(unittest.TestCase):
    def test_scores_small_batches_with_zscore(self) -> None:
        result = score_orders(
            [
                {"id": "1", "amount": 20, "quantity": 1, "hour": 12, "ordersLastHour": 1},
                {"id": "2", "amount": 22, "quantity": 1, "hour": 13, "ordersLastHour": 1},
                {"id": "3", "amount": 900, "quantity": 8, "hour": 3, "ordersLastHour": 9},
            ]
        )
        self.assertEqual(result["status"], "ready")
        self.assertGreaterEqual(result["flagged"], 1)


class SentimentTests(unittest.TestCase):
    def test_positive_and_negative_labels(self) -> None:
        result = analyze_texts(
            [
                {"id": "a", "text": "Excellent quality and amazing service"},
                {"id": "b", "text": "Terrible broken product and refund please"},
            ]
        )
        labels = {item["id"]: item["label"] for item in result["items"]}
        self.assertEqual(labels["a"], "positive")
        self.assertEqual(labels["b"], "negative")


class AutoMLTests(unittest.TestCase):
    def test_compares_models(self) -> None:
        rows = []
        for index in range(24):
            rows.append(
                {
                    "price": 10 + index,
                    "stock": 5 + (index % 7),
                    "active": index % 2,
                    "label": "healthy" if index % 2 == 0 else "risk",
                }
            )
        result = run_automl(rows)
        self.assertEqual(result["status"], "ready")
        self.assertTrue(result["winner"])
        self.assertGreaterEqual(len(result["candidates"]), 2)


if __name__ == "__main__":
    unittest.main()
