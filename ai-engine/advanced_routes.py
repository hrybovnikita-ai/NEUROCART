from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from advanced_features import apply_resource_limits, compile_neural_graph, recommendation_lab, score_drift

router = APIRouter(prefix="/advanced", tags=["advanced"])


class NeuralCompileBody(BaseModel):
    framework: str = "pytorch"
    layers: list[dict] = Field(default_factory=list)


class DriftBody(BaseModel):
    baseline: float
    current: float
    threshold: float = 0.15


class LabBody(BaseModel):
    name: str = "lab"
    top_k: int = 5


@router.get("/resources")
def resources():
    return {"ok": True, **apply_resource_limits()}


@router.post("/neural/compile")
def neural_compile(body: NeuralCompileBody):
    try:
        return compile_neural_graph(body.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/drift/score")
def drift_score(body: DriftBody):
    return score_drift(body.model_dump())


@router.post("/recommendations/lab")
def recommendations_lab(body: LabBody):
    return recommendation_lab(body.model_dump())
