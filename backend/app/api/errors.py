import logging
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.contracts.api import ErrorDetail, ErrorResponse
from app.core.errors import (
    AppError,
    InternalAppError,
    ValidationAppError,
    map_storage_error,
)
from app.storage.errors import StorageError

logger = logging.getLogger("uvicorn.error")


def _build_error_json(err: AppError) -> JSONResponse:
    payload = ErrorResponse(
        error=ErrorDetail(
            code=err.code,
            message=err.message,
            current_revision=err.current_revision,
        )
    )
    return JSONResponse(
        status_code=err.status_code,
        content=payload.model_dump(mode="json"),
    )


async def handle_app_error(
    _request: Request,
    exc: Exception,
) -> JSONResponse:
    if isinstance(exc, AppError):
        return _build_error_json(exc)
    return _build_error_json(InternalAppError())


async def handle_storage_error(
    _request: Request,
    exc: Exception,
) -> JSONResponse:
    if isinstance(exc, StorageError):
        return _build_error_json(map_storage_error(exc))
    return _build_error_json(InternalAppError())


async def handle_request_validation_error(
    _request: Request,
    _exc: Exception,
) -> JSONResponse:
    return _build_error_json(
        ValidationAppError("Некорректные входные данные")
    )


async def handle_unexpected_error(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    logger.error(
        "Unhandled server error on %s %s (%s)",
        request.method,
        request.url.path,
        type(exc).__name__,
    )
    return _build_error_json(InternalAppError())


def register_error_handlers(app: FastAPI) -> None:
    @app.middleware("http")
    async def catch_unhandled_exceptions(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        try:
            return await call_next(request)
        except Exception as exc:  # noqa: BLE001
            return await handle_unexpected_error(request, exc)

    app.add_exception_handler(AppError, handle_app_error)
    app.add_exception_handler(StorageError, handle_storage_error)
    app.add_exception_handler(
        RequestValidationError,
        handle_request_validation_error,
    )
    app.add_exception_handler(Exception, handle_unexpected_error)
