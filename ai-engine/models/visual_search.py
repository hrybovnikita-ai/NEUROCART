from __future__ import annotations

from functools import lru_cache
from io import BytesIO
import os
from pathlib import Path
import sys

import torch
import torch.nn.functional as functional
from PIL import Image, UnidentifiedImageError
from torchvision.models import ResNet18_Weights, resnet18
from torchvision.transforms import Compose, Normalize, Resize, ToTensor


BASE_DIR = Path(__file__).resolve().parents[1]
DATASET_DIR = Path(
    os.environ.get(
        "NEUROCART_IMAGE_DATASET",
        str(BASE_DIR / "datasets" / "images"),
    )
)
SUPPORTED_FORMATS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


class VisualSearchNetwork(torch.nn.Module):
    def __init__(self, pretrained: bool = True) -> None:
        super().__init__()
        weights = ResNet18_Weights.DEFAULT if pretrained else None
        backbone = resnet18(weights=weights, progress=False)
        self.encoder = torch.nn.Sequential(*list(backbone.children())[:-1])
        self.transform = (
            weights.transforms()
            if weights is not None
            else Compose(
                [
                    Resize((224, 224)),
                    ToTensor(),
                    Normalize(
                        mean=(0.485, 0.456, 0.406),
                        std=(0.229, 0.224, 0.225),
                    ),
                ]
            )
        )
        self.eval()

    def extract_features(
        self,
        image: str | Path | bytes | Image.Image,
    ) -> torch.Tensor:
        if isinstance(image, Image.Image):
            source = image.convert("RGB")
        elif isinstance(image, bytes):
            source = Image.open(BytesIO(image)).convert("RGB")
        else:
            with Image.open(image) as opened:
                source = opened.convert("RGB")

        with torch.inference_mode():
            tensor = self.transform(source).unsqueeze(0)
            return functional.normalize(self.encoder(tensor).flatten(1), dim=1)


def _dataset_images() -> list[Path]:
    if not DATASET_DIR.is_dir():
        raise FileNotFoundError("The visual-search image dataset is not configured.")
    return sorted(
        path
        for path in DATASET_DIR.rglob("*")
        if path.is_file() and path.suffix.lower() in SUPPORTED_FORMATS
    )


@lru_cache(maxsize=1)
def get_visual_search_model() -> VisualSearchNetwork:
    torch.set_num_threads(1)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="backslashreplace")
    return VisualSearchNetwork()


def search_similar_images(
    query_path: str | Path,
    top_k: int = 5,
    model: VisualSearchNetwork | None = None,
) -> list[dict[str, str | float]]:
    query_file = Path(query_path).resolve()
    if not query_file.is_file():
        raise FileNotFoundError("The query image does not exist.")
    if top_k < 1 or top_k > 20:
        raise ValueError("top_k must be between 1 and 20.")

    candidates = [
        path for path in _dataset_images() if path.resolve() != query_file
    ]
    return _rank_images(query_file, candidates, top_k, model)


def search_similar_image_bytes(
    query_image: bytes,
    top_k: int = 5,
    model: VisualSearchNetwork | None = None,
) -> list[dict[str, str | float]]:
    if top_k < 1 or top_k > 20:
        raise ValueError("top_k must be between 1 and 20.")
    try:
        with Image.open(BytesIO(query_image)) as opened:
            query = opened.convert("RGB")
    except (OSError, UnidentifiedImageError) as error:
        raise ValueError("The uploaded query is not a supported image.") from error
    return _rank_images(query, _dataset_images(), top_k, model)


def _rank_images(
    query: Image.Image | Path,
    candidates: list[Path],
    top_k: int,
    model: VisualSearchNetwork | None,
) -> list[dict[str, str | float]]:
    if not candidates:
        raise ValueError("The visual-search image dataset is empty.")

    image_model = model or get_visual_search_model()
    query_features = image_model.extract_features(query)
    results: list[dict[str, str | float]] = []

    for candidate in candidates:
        try:
            features = image_model.extract_features(candidate)
        except (OSError, UnidentifiedImageError):
            continue
        similarity = functional.cosine_similarity(
            query_features,
            features,
            dim=1,
        ).item()
        score = round(max(0.0, min(1.0, similarity)) * 100, 2)
        results.append(
            {
                "product": candidate.stem,
                "image": candidate.relative_to(DATASET_DIR).as_posix(),
                "similarity": score,
                "confidence": score,
            }
        )

    if not results:
        raise ValueError("No readable images were found in the visual-search dataset.")
    return sorted(results, key=lambda item: item["similarity"], reverse=True)[:top_k]


def cached_resnet18_weights() -> bool:
    weights_file = Path(torch.hub.get_dir()) / "checkpoints" / "resnet18-f37072fd.pth"
    return weights_file.is_file()
