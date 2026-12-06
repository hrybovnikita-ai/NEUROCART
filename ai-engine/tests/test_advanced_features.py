import unittest

from advanced_features import compile_neural_graph, recommendation_lab, score_drift, estimate_parameters


class AdvancedFeaturesTests(unittest.TestCase):
    def test_parameter_estimate(self):
        layers = [
            {"type": "dense", "units": 8},
            {"type": "relu"},
            {"type": "dense", "units": 4},
        ]
        self.assertEqual(estimate_parameters(layers), 8 * 4 + 4)

    def test_compile_requires_dense(self):
        with self.assertRaises(ValueError):
            compile_neural_graph({"layers": [{"type": "relu"}, {"type": "tanh"}]})

    def test_drift_detection(self):
        ok = score_drift({"baseline": 1.0, "current": 1.05, "threshold": 0.15})
        self.assertFalse(ok["drifted"])
        bad = score_drift({"baseline": 1.0, "current": 1.5, "threshold": 0.15})
        self.assertTrue(bad["drifted"])

    def test_recommendation_lab(self):
        result = recommendation_lab({"top_k": 3, "name": "probe"})
        self.assertTrue(result["ok"])
        self.assertEqual(result["topK"], 3)


if __name__ == "__main__":
    unittest.main()
