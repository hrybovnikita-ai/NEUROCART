from typing import Literal
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat
from supervised_routes import owner
from studio import prepare_data, optimize_price, inventory_forecast

router = APIRouter()

class ImportData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    content: str = Field(max_length=800000)
    format: Literal["csv", "json", "xlsx"]
    deduplicate: bool = True

class Observation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    price: FiniteFloat = Field(gt=0, le=1e9)
    quantity: FiniteFloat = Field(ge=0, le=1e9)

class Pricing(BaseModel):
    model_config = ConfigDict(extra="forbid")
    current_price: FiniteFloat = Field(gt=0, le=1e9)
    unit_cost: FiniteFloat = Field(ge=0, le=1e9)
    observations: list[Observation] = Field(max_length=90)
    horizon_days: int = Field(default=30, ge=1, le=90)

class Stock(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(max_length=100)
    name: str = Field(max_length=200)
    stock: int = Field(ge=0)
    threshold: int = Field(ge=0)
    daily: list[FiniteFloat] = Field(max_length=90)

class Inventory(BaseModel):
    model_config = ConfigDict(extra="forbid")
    products: list[Stock] = Field(max_length=1000)
    lead_days: int = Field(default=7, ge=1, le=90)

@router.post("/studio/data")
def import_data(body: ImportData, request: Request):
    owner(request, "ai:infer")
    try:
        return prepare_data(**body.model_dump())
    except Exception as error:
        if isinstance(error, ValueError):
            raise HTTPException(422, str(error)) from error
        raise HTTPException(422, "File could not be parsed. Check its format and contents.") from error

@router.post("/studio/pricing")
def pricing(body: Pricing, request: Request):
    owner(request, "ai:infer")
    return optimize_price(**body.model_dump())

@router.post("/studio/inventory")
def inventory(body: Inventory, request: Request):
    owner(request, "ai:infer")
    return inventory_forecast(**body.model_dump())
