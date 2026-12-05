import unittest

from churn import predict_churn, train_churn


class ChurnTests(unittest.TestCase):
    def test_predict_ranks_inactive_customers_higher(self):
        result = predict_churn(
            [
                {
                    "id": "a",
                    "name": "Active",
                    "orders": 12,
                    "revenue": 2400,
                    "daysSinceLastOrder": 3,
                    "tenureDays": 200,
                },
                {
                    "id": "b",
                    "name": "Dormant",
                    "orders": 1,
                    "revenue": 40,
                    "daysSinceLastOrder": 140,
                    "tenureDays": 200,
                },
            ]
        )
        self.assertEqual(result["summary"]["scored"], 2)
        dormant = next(item for item in result["customers"] if item["id"] == "b")
        active = next(item for item in result["customers"] if item["id"] == "a")
        self.assertGreater(dormant["churnRisk"], active["churnRisk"])

    def test_train_returns_metrics(self):
        result = train_churn(samples=120, epochs=8, seed=3)
        self.assertEqual(result["status"], "trained")
        self.assertIn("mae", result["metrics"])


if __name__ == "__main__":
    unittest.main()
