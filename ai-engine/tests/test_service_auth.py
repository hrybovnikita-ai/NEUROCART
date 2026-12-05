import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from service_auth import path_requires_service_jwt, service_jwt_required


class ServiceAuthTests(unittest.TestCase):
    def test_path_guards(self) -> None:
        self.assertTrue(path_requires_service_jwt("/train/recommendations"))
        self.assertFalse(path_requires_service_jwt("/health"))

    def test_open_when_secret_missing(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            self.assertFalse(service_jwt_required())

    def test_middleware_blocks_train_without_token_when_enforced(self) -> None:
        from main import app

        env = {
            "INTERNAL_SERVICE_JWT_SECRET": "x" * 32,
            "AI_ENGINE_REQUIRE_SERVICE_JWT": "1",
        }
        with patch.dict(os.environ, env, clear=False):
            client = TestClient(app, raise_server_exceptions=False)
            response = client.post("/train/recommendations", json={"epochs": 5, "samples": 100})
            self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()