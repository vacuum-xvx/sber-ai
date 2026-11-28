import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.health import router
from app.config import Settings
from app.contracts import CONTRACT_VERSION

logger = logging.getLogger("uvicorn.error")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    app = FastAPI(title="Aporia AI", version=CONTRACT_VERSION)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "If-Match"],
        expose_headers=["ETag"],
    )
    app.include_router(router)
    logger.info("Aporia API configured for %s", settings.app_env)
    return app


app = create_app()
