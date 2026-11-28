import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncEngine

from app.api.errors import register_error_handlers
from app.api.health import router as health_router
from app.api.sessions import router as sessions_router
from app.config import Settings
from app.contracts import CONTRACT_VERSION
from app.contracts.protocols import Domain, TurnRunner
from app.core.container import build_container

logger = logging.getLogger("uvicorn.error")


def create_app(
    settings: Settings | None = None,
    *,
    engine: AsyncEngine | None = None,
    domain: Domain | None = None,
    turn_runner: TurnRunner | None = None,
) -> FastAPI:
    resolved_settings = settings or Settings()
    container = build_container(
        resolved_settings,
        engine=engine,
        domain=domain,
        turn_runner=turn_runner,
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        yield
        await container.aclose()

    app = FastAPI(
        title="Aporia AI",
        version=CONTRACT_VERSION,
        lifespan=lifespan,
    )
    app.state.container = container

    register_error_handlers(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "If-Match"],
        expose_headers=["ETag"],
    )
    app.include_router(health_router)
    app.include_router(sessions_router)
    logger.info("Aporia API configured for %s", resolved_settings.app_env)
    return app


app = create_app()
