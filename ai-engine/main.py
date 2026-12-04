import logging
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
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

from PIL import Image
from pydantic import BaseModel, Field

from insights import customer_segments, demand_forecast, sales_anomalies
from predict import load_model, predict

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
        },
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
            }
        ]
    }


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

    try:

        results = search_similar_image_bytes(image_bytes, top_k)

    except FileNotFoundError as error:

        raise HTTPException(
            status_code=503,
            detail=str(error)
        ) from error

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error

    return {
        "engine": "NEUROCART Local AI Engine",
        "model": "ResNet18",
        "framework": "PyTorch",
        "totalResults": len(results),
        "results": results,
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


@app.post("/insights/forecast")
def insights_forecast(payload: SeriesRequest):
    return demand_forecast(payload.values, payload.horizon)


@app.post("/insights/segments")
def insights_segments(payload: SegmentRequest):
    return customer_segments(payload.points)


@app.post("/insights/anomalies")
def insights_anomalies(payload: SeriesRequest):
    return sales_anomalies(payload.values)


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
