import unittest

from inventory_intel import predict_inventory


class InventoryIntelTests(unittest.TestCase):
    def test_predicts_reorder_for_fast_moving_stock(self) -> None:
        result = predict_inventory([
            {
                "id": "p-1",
                "name": "Fast SKU",
                "sku": "FAST-1",
                "stock": 2,
                "units_sold_30d": 60,
            }
        ])
        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["items"][0]["recommendedReorder"] > 0, True)
        self.assertIn(result["items"][0]["risk"], {"critical", "watch", "out_of_stock", "stable"})

    def test_handles_empty_catalog(self) -> None:
        result = predict_inventory([])
        self.assertEqual(result["status"], "insufficient_data")
        self.assertEqual(result["items"], [])


if __name__ == "__main__":
    unittest.main()