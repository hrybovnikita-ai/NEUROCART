from typing import Annotated

from pydantic import BaseModel, Field, FiniteFloat


Feature = Annotated[
    FiniteFloat,
    Field(ge=0, le=1)
]


class ProductFeatures(BaseModel):

    id: str | None = None

    name: str = Field(
        min_length=1,
        max_length=200
    )

    features: list[Feature] = Field(
        min_length=4,
        max_length=4
    )


ProductInput = ProductFeatures


class RecommendationRequest(BaseModel):

    products: list[ProductFeatures] = Field(
        min_length=1,
        max_length=500
    )

    top_k: int = Field(
        default=5,
        ge=1,
        le=100
    )


class RecommendationResult(BaseModel):

    product: str
    score: float


class RecommendationResponse(BaseModel):

    status: str
    model: str
    total_results: int
    results: list[RecommendationResult]
