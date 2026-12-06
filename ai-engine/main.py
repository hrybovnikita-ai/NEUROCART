import logging
import tempfile
from contextlib import asynccontextmanager
from functools import wraps
from pathlib import Path
from time import perf_counter
from typing import Annotated

import torch
import uvicorn

from fastapi import (
    FastAPI,
    HTTPException,
    UploadFile,
    File,
    Query,
    Request
)
from models.visual_search import (
    cached_resnet18_weights,
    search_similar_image_bytes,
)

from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from PIL import Image
from pydantic import BaseModel, Field

from automl import run_automl
from churn import predict_churn, train_churn
from fraud import score_orders
from insights import customer_segments, demand_forecast, sales_anomalies
from inventory_intel import predict_inventory
from monitoring import monitor
from predict import load_model, predict
from sentiment import analyze_texts
from train_service import evaluate_recommendations, train_recommendations
from service_auth import enforce_service_jwt
from supervised_routes import router as supervised_router
from studio_routes import router as studio_router
from advanced_routes import router as advanced_router
from advanced_features import apply_resource_limits

from schemas import (
    RecommendationRequest,
    RecommendationResponse
)


# ==========================================
# CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

MODEL_PATH = (
    BASE_DIR / "weights" / "recommendations.pth"
)

MAX_UPLOAD_SIZE = 10 * 1024 * 1024
MAX_IMAGE_BYTES = 8 * 1024 * 1024

SUPPORTED_IMAGES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}
SUPPORTED_IMAGE_TYPES = SUPPORTED_IMAGES

logging.basicConfig(level=logging.INFO)

logger = logging.getLogger("neurocart")


def record_route(route: str):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            started = perf_counter()
            ok = True
            detail = None
            try:
                return func(*args, **kwargs)
            except HTTPException as error:
                ok = False
                detail = str(error.detail)
                raise
            except Exception as error:
                ok = False
                detail = error.__class__.__name__
                raise
            finally:
                monitor.record(route, (perf_counter() - started) * 1000, ok=ok, detail=detail)

        return wrapper

    return decorator


# ==========================================
# AI ENGINE LIFESPAN
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    print("=" * 50)
    print("NEUROCART AI ENGINE")
    print("=" * 50)

    torch.set_num_threads(2)

    app.state.recommendation_model = None

    try:

        app.state.recommendation_model = load_model()

        print("[OK] Recommendation model loaded")

    except Exception:

        logger.exception(
            "Recommendation model unavailable"
        )

    print("[OK] FastAPI server started")
    print("Device: CPU")
    print("API: http://127.0.0.1:8000")
    print("Docs: http://127.0.0.1:8000/docs")

    yield

    app.state.recommendation_model = None

    print("NEUROCART AI Engine stopped")


# ==========================================
# FASTAPI APPLICATION
# ==========================================

app = FastAPI(

    title="NEUROCART AI Engine",

    description=(
        "Local neural networks and "
        "machine learning API"
    ),

    version="1.0.0",

    lifespan=lifespan
)


@app.middleware("http")
async def internal_service_jwt_middleware(request: Request, call_next):
    try:
        await enforce_service_jwt(request)
    except HTTPException as error:
        return JSONResponse(status_code=error.status_code, content={"detail": error.detail})
    return await call_next(request)

app.include_router(supervised_router)
app.include_router(studio_router)
app.include_router(advanced_router)
apply_resource_limits()


# ==========================================
# ROOT ENDPOINT
# ==========================================

@app.get("/")
def root():

    return {
        "name": "NEUROCART AI Engine",
        "version": "1.0.0",
        "status": "online",
        "framework": "FastAPI",
        "device": "CPU",
        "documentation": "/docs"
    }


# ==========================================
# SYSTEM HEALTH
# ==========================================

@app.get("/health")
def public_health(request: Request):

    recommendation_model_ready = (
        request.app.state.recommendation_model is not None
    )

    return {
        "status": "ok" if recommendation_model_ready else "degraded",
        "engine": "NEUROCART Local AI Engine",
        "models": {
            "recommendations": (
                "ready" if recommendation_model_ready else "unavailable"
            ),
            "visualSearch": (
                "ready"
                if cached_resnet18_weights()
                else "weights-download-on-first-use"
            ),
            "insights": "ready",
            "inventory": "ready",
            "monitoring": "ready",
            "churn": "ready",
            "trainingStudio": "ready",
            "dataStudio": "ready",
            "dynamicPricing": "ready",
            "smartInventory": "ready",
        },
        "monitoring": monitor.summary(),
    }


@app.get("/api/health")
def health(request: Request):

    ready = (
        request.app.state.recommendation_model
        is not None
    )

    return {
        "status": "online" if ready else "degraded",
        "engine": "NEUROCART",
        "device": "CPU",
        "pytorch_version": torch.__version__,
        "recommendations": (
            "ready" if ready else "unavailable"
        ),
        "visual_search": "on-demand"
    }


# ==========================================
# AI MODELS
# ==========================================

@app.get("/api/models")
def get_models(request: Request):

    return {
        "models": [
            {
                "id": "recommendations",
                "name": "Recommendation Network",
                "framework": "PyTorch",
                "architecture": "MLP",
                "status": (
                    "ready"
                    if request.app.state.recommendation_model
                    is not None
                    else "unavailable"
                )
            },
            {
                "id": "visual-search",
                "name": "Visual Search",
                "framework": "PyTorch",
                "architecture": "ResNet18",
                "status": "on-demand"
            },
            {
                "id": "demand-forecast",
                "name": "Demand Forecast",
                "framework": "NumPy least squares",
                "status": "ready"
            },
            {
                "id": "customer-insights",
                "name": "Customer Insights",
                "framework": "NumPy k-means and z-score",
                "status": "ready"
            },
            {
                "id": "churn-prediction",
                "name": "Customer Churn Prediction",
                "framework": "PyTorch",
                "architecture": "MLP",
                "status": "ready"
            },
            {
                "id": "training-studio",
                "name": "Model Training Studio",
                "framework": "PyTorch",
                "status": "ready"
            },
            {
                "id": "data-studio",
                "name": "AI Data Studio",
                "framework": "Pandas · openpyxl",
                "status": "ready"
            },
            {
                "id": "dynamic-pricing",
                "name": "AI Dynamic Pricing",
                "framework": "scikit-learn Ridge",
                "status": "ready"
            },
            {
                "id": "smart-inventory",
                "name": "Smart Inventory Management",
                "framework": "NumPy safety stock",
                "status": "ready"
            }
        ]
    }


@record_route("recommendations")
def score_products(
    payload: RecommendationRequest,
    request: Request,
) -> list[dict[str, object]]:

    model = request.app.state.recommendation_model

    if model is None:

        raise HTTPException(
            status_code=503,
            detail="Recommendation model unavailable"
        )

    try:

        products = [
            product.model_dump(exclude_none=True)
            for product in payload.products
        ]

        return predict(model, products)

    except Exception as error:

        logger.exception("Prediction failed")

        raise HTTPException(
            status_code=500,
            detail="Prediction failed"
        ) from error


# ==========================================
# AI RECOMMENDATIONS
# ==========================================

@app.post(
    "/api/recommendations",
    response_model=RecommendationResponse
)
def recommendations(
    payload: RecommendationRequest,
    request: Request
):

    results = score_products(payload, request)[:payload.top_k]

    return {
        "status": "success",
        "model": "RecommendationNetwork",
        "total_results": len(results),
        "results": results
    }


@app.post("/recommendations")
def engine_recommendations(
    payload: RecommendationRequest,
    request: Request
):

    return score_products(payload, request)


@app.post("/visual-search")
async def local_visual_search(
    image: Annotated[UploadFile, File()],
    top_k: Annotated[int, Query(ge=1, le=20)] = 5,
):

    if image.content_type not in SUPPORTED_IMAGE_TYPES:

        raise HTTPException(
            status_code=415,
            detail="Upload a JPEG, PNG, or WebP image."
        )

    image_bytes = await image.read(MAX_IMAGE_BYTES + 1)
    await image.close()

    if len(image_bytes) > MAX_IMAGE_BYTES:

        raise HTTPException(
            status_code=413,
            detail="The image exceeds the 8 MB limit."
        )

    started = perf_counter()
    try:
        results = search_similar_image_bytes(image_bytes, top_k)
        monitor.record(
            "visual-search",
            (perf_counter() - started) * 1000,
            ok=True,
        )
    except FileNotFoundError as error:
        monitor.record(
            "visual-search",
            (perf_counter() - started) * 1000,
            ok=False,
            detail=str(error),
        )
        raise HTTPException(
            status_code=503,
            detail=str(error)
        ) from error
    except ValueError as error:
        monitor.record(
            "visual-search",
            (perf_counter() - started) * 1000,
            ok=False,
            detail=str(error),
        )
        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error

    enriched = [
        {**item, "confidence": item.get("similarity")}
        for item in results
    ]
    top_confidence = enriched[0]["confidence"] if enriched else 0
    return {
        "engine": "NEUROCART Local AI Engine",
        "model": "ResNet18",
        "framework": "PyTorch",
        "totalResults": len(enriched),
        "confidence": top_confidence,
        "results": enriched,
    }


# ==========================================
# AI VISUAL SEARCH
# ==========================================

def run_visual_search(path: Path, top_k: int):

    from visual_search import search_similar_images

    with Image.open(path) as image:

        if image.format not in {"JPEG", "PNG", "WEBP"}:
            raise ValueError("Unsupported image format")

        if image.width * image.height > 20_000_000:
            raise ValueError("Image dimensions too large")

        image.verify()

    return search_similar_images(path, top_k)


@app.post("/api/visual-search")
async def visual_search(
    file: UploadFile = File(...),
    top_k: int = Query(default=5, ge=1, le=20)
):

    temp_path = None

    try:

        if file.content_type not in SUPPORTED_IMAGES:

            raise HTTPException(
                status_code=415,
                detail="Unsupported image format"
            )

        content = await file.read(MAX_UPLOAD_SIZE + 1)

        if len(content) > MAX_UPLOAD_SIZE:

            raise HTTPException(
                status_code=413,
                detail="Maximum image size is 10 MB"
            )

        with tempfile.NamedTemporaryFile(
            suffix=".img",
            delete=False
        ) as temp_file:

            temp_file.write(content)

            temp_path = Path(temp_file.name)

        results = await run_in_threadpool(
            run_visual_search,
            temp_path,
            top_k
        )

        return {
            "status": "success",
            "model": "ResNet18",
            "total_results": len(results),
            "results": results
        }

    except HTTPException:

        raise

    except (ValueError, OSError):

        logger.exception("Invalid image or dataset")

        raise HTTPException(
            status_code=422,
            detail="Invalid image or unavailable dataset"
        )

    except Exception:

        logger.exception("Visual search failed")

        raise HTTPException(
            status_code=500,
            detail="Visual search failed"
        )

    finally:

        await file.close()

        if temp_path is not None:

            temp_path.unlink(missing_ok=True)


class SeriesRequest(BaseModel):
    values: list[float] = Field(min_length=0, max_length=366)
    horizon: int = Field(default=7, ge=1, le=30)


class SegmentRequest(BaseModel):
    points: list[list[float]] = Field(min_length=0, max_length=500)
    clusters: int = Field(default=2, ge=2, le=8)


class InventoryItemRequest(BaseModel):
    id: str
    name: str
    sku: str
    stock: int = Field(ge=0)
    units_sold_30d: float = Field(ge=0, default=0)


class InventoryRequest(BaseModel):
    items: list[InventoryItemRequest] = Field(max_length=500)
    horizon_days: int = Field(default=14, ge=1, le=90)
    lead_time_days: int = Field(default=7, ge=1, le=60)


@app.get("/api/monitoring/metrics")
def monitoring_metrics():
    return monitor.summary()


@app.get("/api/monitoring/history")
def monitoring_history(limit: int = Query(default=50, ge=1, le=200)):
    return {"items": monitor.history(limit)}


@app.post("/insights/forecast")
@record_route("insights/forecast")
def insights_forecast(payload: SeriesRequest):
    return demand_forecast(payload.values, payload.horizon)


@app.post("/insights/segments")
@record_route("insights/segments")
def insights_segments(payload: SegmentRequest):
    return customer_segments(payload.points, payload.clusters)


@app.post("/insights/anomalies")
@record_route("insights/anomalies")
def insights_anomalies(payload: SeriesRequest):
    return sales_anomalies(payload.values)


@app.post("/insights/inventory")
@record_route("insights/inventory")
def insights_inventory(payload: InventoryRequest):
    return predict_inventory(
        [item.model_dump() for item in payload.items],
        horizon_days=payload.horizon_days,
        lead_time_days=payload.lead_time_days,
    )


class TrainRequest(BaseModel):
    epochs: int = Field(default=40, ge=5, le=200)
    samples: int = Field(default=600, ge=100, le=5000)
    features: list[list[float]] | None = Field(
        default=None,
        description="Optional Nx4 feature rows derived from the merchant catalog.",
    )


@app.get("/evaluate/recommendations")
@record_route("evaluate/recommendations")
def evaluate_recommendation_model():
    return evaluate_recommendations()


@app.post("/train/recommendations")
@record_route("train/recommendations")
def train_recommendation_model(payload: TrainRequest, request: Request):
    result = train_recommendations(
        epochs=payload.epochs,
        samples=payload.samples,
        feature_rows=payload.features,
    )
    try:
        load_model.cache_clear()
        request.app.state.recommendation_model = load_model()
    except Exception:
        logger.exception("Unable to reload recommendation weights after training")
    return result


class ChurnCustomer(BaseModel):
    id: str | None = None
    name: str | None = None
    orders: float = Field(default=0, ge=0)
    revenue: float = Field(default=0, ge=0)
    daysSinceLastOrder: float = Field(default=90, ge=0)
    tenureDays: float = Field(default=30, ge=0)


class ChurnRequest(BaseModel):
    customers: list[ChurnCustomer] = Field(default_factory=list, max_length=500)


class ChurnTrainRequest(BaseModel):
    epochs: int = Field(default=40, ge=5, le=200)
    samples: int = Field(default=400, ge=100, le=5000)
    seed: int = Field(default=7, ge=0, le=10_000)


class StudioTrainRequest(BaseModel):
    model: str = Field(default="recommendations")
    epochs: int = Field(default=40, ge=5, le=200)
    samples: int = Field(default=600, ge=100, le=5000)
    features: list[list[float]] | None = None
    seed: int = Field(default=42, ge=0, le=10_000)


@app.post("/insights/churn")
@record_route("insights/churn")
def insights_churn(payload: ChurnRequest):
    return predict_churn([item.model_dump() for item in payload.customers])


@app.post("/train/churn")
@record_route("train/churn")
def train_churn_model(payload: ChurnTrainRequest):
    return train_churn(samples=payload.samples, epochs=payload.epochs, seed=payload.seed)


@app.post("/insights/fraud")
@record_route("insights/fraud")
def insights_fraud(payload: dict):
    return score_orders(payload.get("orders") or [])


@app.post("/insights/sentiment")
@record_route("insights/sentiment")
def insights_sentiment(payload: dict):
    return analyze_texts(payload.get("items") or [])


@app.post("/train/automl")
@record_route("train/automl")
def train_automl(payload: dict):
    return run_automl(payload.get("rows") or [], label_key=payload.get("labelKey") or "label")


@app.post("/train/studio")
@record_route("train/studio")
def train_studio(payload: StudioTrainRequest, request: Request):
    model_key = payload.model.strip().lower()
    if model_key in {"recommendations", "recommendation"}:
        result = train_recommendations(
            epochs=payload.epochs,
            samples=payload.samples,
            feature_rows=payload.features,
        )
        try:
            load_model.cache_clear()
            request.app.state.recommendation_model = load_model()
        except Exception:
            logger.exception("Unable to reload recommendation weights after studio training")
        return {"modelKey": "recommendations", **result}
    if model_key in {"churn", "churn-prediction"}:
        result = train_churn(samples=payload.samples, epochs=payload.epochs, seed=payload.seed)
        return {"modelKey": "churn", **result}
    raise HTTPException(status_code=400, detail="Unsupported studio model. Use recommendations or churn.")


# ==========================================
# SERVER START
# ==========================================

if __name__ == "__main__":

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=False
    )
