import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
import supervised


class SupervisedTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.patch = patch.object(supervised, "REGISTRY", Path(self.temp.name))
        self.patch.start()
        rng = np.random.default_rng(7)
        self.rows = rng.random((50, 4)).tolist()
        self.targets = [float(sum(row) / 4) for row in self.rows]

    def tearDown(self):
        self.patch.stop()
        self.temp.cleanup()

    def test_all_frameworks_save_evaluate_and_reload(self):
        for framework in ["pytorch", "keras", "sklearn"]:
            with self.subTest(framework=framework):
                result = supervised.train("owner-a", self.rows, self.targets, framework, epochs=2)
                self.assertEqual(result["split"], {"train": 30, "validation": 10, "test": 10})
                self.assertTrue(np.isfinite(result["metrics"]["test"]["rmse"]))
                prediction = supervised.infer("owner-a", result["version"], self.rows[:3])
                self.assertEqual(len(prediction["predictions"]), 3)
                self.assertEqual(prediction, supervised.infer("owner-a", result["version"], self.rows[:3]))
                with self.assertRaises(FileNotFoundError):
                    supervised.infer("owner-b", result["version"], self.rows[:3])

    def test_invalid_data_paths_and_artifact_tampering(self):
        with self.assertRaises(ValueError):
            supervised.train("owner", self.rows, [float("nan")] * 50)
        with self.assertRaises(ValueError):
            supervised.manifest("owner", "../../model")
        result = supervised.train("owner", self.rows, self.targets, "sklearn", epochs=1)
        path = supervised._directory("owner", result["version"]) / "model.json"
        path.write_text(json.dumps({"coef": [0, 0, 0, 0], "intercept": 1}))
        with self.assertRaisesRegex(ValueError, "integrity"):
            supervised.infer("owner", result["version"], self.rows[:1])

    def test_missing_values_are_imputed_and_versions_are_immutable(self):
        self.rows[0][0] = None
        first = supervised.train("owner", self.rows, self.targets, "sklearn", epochs=1)
        second = supervised.train("owner", self.rows, self.targets, "sklearn", epochs=1)
        self.assertNotEqual(first["version"], second["version"])
        self.assertEqual(first["metrics"], second["metrics"])
        self.assertTrue(np.isfinite(supervised.infer("owner", first["version"], [[None, 0, 1, None]])["predictions"]).all())
