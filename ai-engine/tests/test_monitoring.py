import unittest

from monitoring import monitor


class MonitoringTests(unittest.TestCase):
    def setUp(self) -> None:
        monitor._history.clear()
        monitor._routes.clear()

    def test_summary_tracks_routes_and_errors(self) -> None:
        monitor.record("recommendations", 12.5, ok=True)
        monitor.record("recommendations", 10.0, ok=False, detail="failure")
        summary = monitor.summary()
        self.assertEqual(summary["requestsTotal"], 2)
        self.assertEqual(summary["errorsTotal"], 1)
        self.assertIn("recommendations", summary["routes"])

    def test_history_returns_recent_entries(self) -> None:
        monitor.record("insights/forecast", 4.0, ok=True)
        history = monitor.history(limit=5)
        self.assertEqual(len(history), 1)
        self.assertEqual(history[0]["route"], "insights/forecast")


if __name__ == "__main__":
    unittest.main()