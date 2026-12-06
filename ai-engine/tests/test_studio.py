import base64
import json
import unittest

from studio import inventory_forecast, optimize_price, prepare_data


class StudioDataTests(unittest.TestCase):
    def test_prepare_csv_cleans_empty_and_duplicates(self) -> None:
        csv = "price,qty,label\n10,2,a\n\n10,2,a\n12,3,b\n"
        content = base64.b64encode(csv.encode("utf-8")).decode("ascii")
        result = prepare_data(content, "csv", deduplicate=True)
        self.assertEqual(result["columns"], ["price", "qty", "label"])
        self.assertEqual(result["cleaning"]["duplicatesRemoved"], 1)
        self.assertEqual(result["cleaning"]["emptyRowsRemoved"], 1)
        self.assertEqual(len(result["rows"]), 2)
        self.assertTrue(result["profiles"][0]["numeric"])

    def test_prepare_json_rejects_nested_objects(self) -> None:
        payload = base64.b64encode(json.dumps([{"a": 1}, {"a": {"b": 2}}]).encode()).decode()
        with self.assertRaises(ValueError):
            prepare_data(payload, "json")


class StudioPricingTests(unittest.TestCase):
    def test_optimize_price_with_elastic_history(self) -> None:
        observations = [{"price": 20 - i * 0.4, "quantity": 5 + i * 0.8} for i in range(20)]
        result = optimize_price(current_price=16, unit_cost=8, observations=observations, horizon_days=30)
        self.assertEqual(result["status"], "ready")
        self.assertIn("recommendedPrice", result)
        self.assertGreater(len(result["curve"]), 0)

    def test_optimize_price_requires_history(self) -> None:
        result = optimize_price(current_price=10, unit_cost=4, observations=[{"price": 10, "quantity": 2}] * 5)
        self.assertEqual(result["status"], "insufficient_history")


class StudioInventoryTests(unittest.TestCase):
    def test_inventory_forecast_flags_low_stock(self) -> None:
        products = [
            {
                "id": "p1",
                "name": "Fast",
                "stock": 2,
                "threshold": 5,
                "daily": [3] * 20,
            },
            {
                "id": "p2",
                "name": "Slow",
                "stock": 40,
                "threshold": 5,
                "daily": [0.2] * 20,
            },
        ]
        result = inventory_forecast(products, lead_days=7)
        self.assertEqual(result["leadDays"], 7)
        self.assertTrue(result["products"][0]["lowStock"])
        self.assertGreater(result["products"][0]["suggestedOrder"], 0)


if __name__ == "__main__":
    unittest.main()
