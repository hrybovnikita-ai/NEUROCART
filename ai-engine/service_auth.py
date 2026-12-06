"""Optional HMAC JWT verification for internal Next.js ↔ AI Engine calls."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Any

from fastapi import HTTPException, Request

ISSUER = "neurocart-api"
AUDIENCE = "neurocart-ai-engine"

_TRAIN_PREFIX = "/train/"
_EVALUATE_PREFIX = "/evaluate/"


def _secret() -> str | None:
    raw = (
        os.getenv("INTERNAL_SERVICE_JWT_SECRET", "").strip()
        or os.getenv("BETTER_AUTH_SECRET", "").strip()
    )
    if len(raw) < 32:
        return None
    return raw


def _truthy(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes"}


def service_jwt_required() -> bool:
    return _truthy("AI_ENGINE_REQUIRE_SERVICE_JWT") or _truthy("INTERNAL_SERVICE_JWT_ENFORCE")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def _verify_token(token: str, required_scopes: set[str]) -> dict[str, Any]:
    secret = _secret()
    if not secret:
        raise HTTPException(status_code=503, detail="Service JWT is not configured on the AI Engine.")

    parts = token.split(".")
    if len(token) > 8192 or len(parts) != 3:
        raise HTTPException(status_code=401, detail="Invalid service token.")

    header_b64, body_b64, signature_b64 = parts
    signing_input = f"{header_b64}.{body_b64}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    try:
        provided = _b64url_decode(signature_b64)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid service token signature.") from exc

    if not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="Invalid service token signature.")

    try:
        header = json.loads(_b64url_decode(header_b64))
        payload = json.loads(_b64url_decode(body_b64))
    except (ValueError, UnicodeDecodeError) as exc:
        raise HTTPException(status_code=401, detail="Invalid service token payload.") from exc

    if not isinstance(header, dict) or header.get("alg") != "HS256" or header.get("typ") != "JWT" or not isinstance(payload, dict):
        raise HTTPException(status_code=401, detail="Invalid service token algorithm or payload.")

    now = int(time.time())
    issued, expires = payload.get("iat"), payload.get("exp")
    if (type(issued) is not int or type(expires) is not int
            or issued > now + 30 or expires <= issued or expires - issued > 900
            or not isinstance(payload.get("sub"), str) or not payload["sub"]
            or not isinstance(payload.get("jti"), str) or not payload["jti"]):
        raise HTTPException(status_code=401, detail="Invalid service token claims.")
    if payload.get("iss") != ISSUER or payload.get("aud") != AUDIENCE:
        raise HTTPException(status_code=401, detail="Invalid service token audience.")
    if expires <= now:
        raise HTTPException(status_code=401, detail="Service token expired.")

    scopes = payload.get("scopes") or []
    if not isinstance(scopes, list) or any(not isinstance(scope, str) for scope in scopes):
        raise HTTPException(status_code=401, detail="Invalid service token scopes.")
    scope_set = {str(item) for item in scopes}
    if required_scopes and not required_scopes.intersection(scope_set):
        raise HTTPException(status_code=403, detail="Service token scope is insufficient.")

    return payload


def required_scopes_for_path(path: str) -> set[str]:
    if path.startswith(_TRAIN_PREFIX):
        return {"ai:train"}
    if path.startswith(_EVALUATE_PREFIX):
        return {"ai:evaluate", "ai:train"}
    if path.startswith("/advanced/neural") or path.startswith("/advanced/recommendations"):
        return {"ai:train", "ai:infer"}
    if path.startswith("/advanced/drift") or path.startswith("/advanced/resources"):
        return {"ai:evaluate", "ai:infer"}
    return {"ai:infer"}


def path_requires_service_jwt(path: str) -> bool:
    return path not in {"/health", "/api/health", "/", "/docs", "/openapi.json", "/redoc"}


async def enforce_service_jwt(request: Request) -> None:
    if not service_jwt_required():
        return
    path = request.url.path
    if not path_requires_service_jwt(path):
        return

    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Service Bearer token is required.")
    token = auth[7:].strip()
    _verify_token(token, required_scopes_for_path(path))
