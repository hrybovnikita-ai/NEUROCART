import unittest

from train_service import evaluate_recommendations, train_recommendations


class TrainServiceTests(unittest.TestCase):
    def test_train_returns_evaluation_metrics(self) -> None:
        result = train_recommendations(epochs=8, samples=120)
        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["dataSource"], "synthetic")
        self.assertIn("version", result)
        self.assertIn("checkpointPath", result)
        self.assertIn("mae", result["metrics"])
        self.assertIn("rmse", result["metrics"])
        self.assertIn("r2", result["metrics"])

    def test_train_accepts_catalog_feature_rows(self) -> None:
        rows = [
            [0.1, 0.2, 0.3, 0.4],
            [0.2, 0.3, 0.4, 0.5],
            [0.3, 0.4, 0.5, 0.6],
            [0.4, 0.5, 0.6, 0.7],
            [0.5, 0.6, 0.7, 0.8],
            [0.6, 0.7, 0.8, 0.9],
            [0.7, 0.2, 0.1, 0.4],
            [0.8, 0.1, 0.2, 0.3],
            [0.9, 0.4, 0.5, 0.6],
            [0.15, 0.55, 0.35, 0.75],
        ]
        result = train_recommendations(epochs=6, samples=120, feature_rows=rows)
        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["dataSource"], "catalog")
        self.assertEqual(result["metrics"]["samples"], 10)

    def test_evaluate_after_training(self) -> None:
        train_recommendations(epochs=5, samples=100)
        result = evaluate_recommendations()
        self.assertEqual(result["status"], "ok")
        self.assertGreaterEqual(result["metrics"]["r2"], -1.0)


if __name__ == "__main__":
    unittest.main()
