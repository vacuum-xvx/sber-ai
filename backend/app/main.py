import logging
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncEngine

from app.api.auth import router as auth_router
from app.api.errors import register_error_handlers
from app.api.health import router as health_router
from app.api.personal_learning import LearningBodyLimit
from app.api.personal_learning import router as personal_learning_router
from app.api.sessions import router as sessions_router
from app.config import Settings
from app.contracts import CONTRACT_VERSION
from app.contracts.protocols import Domain, TurnRunner
from app.core.container import build_container

logger = logging.getLogger("uvicorn.error")


class _RedactAuthCallbackQuery(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        args = record.args
        if isinstance(args, tuple) and len(args) == 5 and isinstance(args[2], str):
            path = args[2].partition("?")[0]
            if path.startswith("/api/auth/") and path.rstrip("/").endswith("/callback"):
                record.args = (*args[:2], path, *args[3:])
        return True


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
    app.add_middleware(LearningBodyLimit)

    @app.middleware("http")
    async def set_sensitive_response_headers(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        response = await call_next(request)
        path = request.url.path
        if path.startswith("/api/auth/"):
            response.headers["Referrer-Policy"] = "no-referrer"
        if path.startswith(("/api/auth/", "/api/sessions", "/api/courses", "/api/topic-dialogues")):
            response.headers["Cache-Control"] = "no-store"
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.cors_origins,
        allow_credentials="*" not in resolved_settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "If-Match"],
        expose_headers=["ETag"],
    )
    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(sessions_router)
    app.include_router(personal_learning_router, tags=["personal-learning"])
    logger.info("Aporia API configured for %s", resolved_settings.app_env)
    return app


logging.getLogger("uvicorn.access").addFilter(_RedactAuthCallbackQuery())
app = create_app()
