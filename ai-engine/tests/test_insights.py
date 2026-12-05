import unittest

from insights import customer_segments, demand_forecast, sales_anomalies


class InsightsEngineTests(unittest.TestCase):
    def test_forecast_blends_smoothing_for_longer_series(self) -> None:
        result = demand_forecast([2, 3, 4, 5, 6], horizon=3)
        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["method"], "ols_exponential_blend")
        self.assertEqual(len(result["forecast"]), 3)
        self.assertTrue(all(value >= 0 for value in result["forecast"]))

    def test_segments_cover_all_points(self) -> None:
        points = [[1, 1], [9, 9], [1.2, 1.1], [8.8, 8.5]]
        result = customer_segments(points, clusters=2)
        self.assertEqual(result["status"], "ok")
        self.assertEqual(len(result["labels"]), len(points))
        self.assertEqual(sum(result["counts"]), len(points))
        if "confidence" in result:
            self.assertGreaterEqual(result["confidence"]["score"], 0)

    def test_anomalies_flag_outliers(self) -> None:
        series = [10, 11, 10, 12, 40, 11, 10]
        result = sales_anomalies(series, z_threshold=2.0)
        self.assertEqual(result["status"], "ok")
        self.assertIn(4, result["indexes"])


if __name__ == "__main__":
    unittest.main()