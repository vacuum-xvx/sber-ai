from fastapi import APIRouter

from app.contracts.api import HealthResponse

router = APIRouter(prefix="/api")


@router.get("/health")
async def health() -> HealthResponse:
    return HealthResponse()
