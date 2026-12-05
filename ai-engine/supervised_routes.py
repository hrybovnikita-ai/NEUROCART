from typing import Literal
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, model_validator
from service_auth import _verify_token
from supervised import train, infer, manifest

router = APIRouter()


class Training(BaseModel):
    model_config = ConfigDict(extra="forbid")
    framework: Literal["pytorch", "keras", "sklearn"] = "pytorch"
    rows: list[list[FiniteFloat | None]] = Field(min_length=20, max_length=5000)
    targets: list[FiniteFloat] = Field(min_length=20, max_length=5000)
    epochs: int = Field(default=20, ge=1, le=200)
    seed: int = Field(default=42, ge=0, le=2147483647)

    @model_validator(mode="after")
    def validate_rows(self):
        if any(len(row) != 4 for row in self.rows) or len(self.rows) != len(self.targets) or any(t < 0 or t > 1 for t in self.targets):
            raise ValueError("Use four features per row and one target in [0,1] per row.")
        return self


class Inference(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: str = Field(pattern=r"^[0-9a-f]{32}$")
    rows: list[list[FiniteFloat | None]] = Field(min_length=1, max_length=1000)

    @model_validator(mode="after")
    def validate_rows(self):
        if any(len(row) != 4 for row in self.rows):
            raise ValueError("Use four features per row.")
        return self


def owner(request, scope):
    token = request.headers.get("authorization", "")
    if not token.startswith("Bearer "):
        raise HTTPException(401, "Service token required.")
    claims = _verify_token(token[7:], {scope})
    if claims["sub"] == "neurocart-internal":
        raise HTTPException(403, "An account-bound token is required.")
    return claims["sub"]


@router.post("/train/supervised")
def train_model(body: Training, request: Request):
    try:
        return train(owner(request, "ai:train"), **body.model_dump())
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@router.post("/inference/supervised")
def predict_model(body: Inference, request: Request):
    try:
        return infer(owner(request, "ai:infer"), body.version, body.rows)
    except FileNotFoundError as error:
        raise HTTPException(404, "Model version not found.") from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@router.get("/evaluate/supervised/{version}")
def model_metrics(version: str, request: Request):
    try:
        return manifest(owner(request, "ai:evaluate"), version)
    except FileNotFoundError as error:
        raise HTTPException(404, "Model version not found.") from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
