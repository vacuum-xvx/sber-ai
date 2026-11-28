from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Header, Query, Response, status

from app.api.dependencies import (
    get_learning_user,
    get_session_service,
    require_session_access,
)
from app.contracts.api import (
    CreateSessionRequest,
    ErrorResponse,
    HistoryResponse,
    MessageResponse,
    PostMessageRequest,
    ProgressResponse,
    SessionResponse,
)
from app.contracts.auth import CurrentUserResponse
from app.core.service import SessionService

ERROR_RESPONSES: dict[int | str, dict[str, Any]] = {
    401: {"model": ErrorResponse, "description": "Sign-in required"},
    403: {"model": ErrorResponse, "description": "Origin forbidden"},
    404: {"model": ErrorResponse, "description": "Session not found"},
    409: {"model": ErrorResponse, "description": "Conflict"},
    412: {"model": ErrorResponse, "description": "Precondition failed"},
    422: {"model": ErrorResponse, "description": "Validation error"},
    500: {"model": ErrorResponse, "description": "Internal server error"},
    503: {"model": ErrorResponse, "description": "Service unavailable"},
}

router = APIRouter(
    prefix="/api",
    tags=["sessions"],
    responses=ERROR_RESPONSES,
)


@router.post(
    "/sessions",
    status_code=status.HTTP_201_CREATED,
    response_model=SessionResponse,
)
async def create_session(
    response: Response,
    user: Annotated[CurrentUserResponse | None, Depends(get_learning_user)],
    service: Annotated[SessionService, Depends(get_session_service)],
    payload: Annotated[CreateSessionRequest | None, Body()] = None,
) -> SessionResponse:
    seed = payload.seed if payload is not None else None
    result, etag = await service.create_session(
        seed=seed,
        owner_id=user.user_id if user else None,
        topic_id=payload.topic_id if payload else None,
    )
    response.headers["ETag"] = etag
    return result


@router.get(
    "/sessions/{session_id}",
    response_model=SessionResponse,
    dependencies=[Depends(require_session_access)],
)
async def get_session(
    session_id: UUID,
    response: Response,
    service: Annotated[SessionService, Depends(get_session_service)],
) -> SessionResponse:
    result, etag = await service.get_session(session_id)
    response.headers["ETag"] = etag
    return result


@router.post(
    "/sessions/{session_id}/messages",
    response_model=MessageResponse,
    dependencies=[Depends(require_session_access)],
)
async def post_message(
    session_id: UUID,
    payload: PostMessageRequest,
    response: Response,
    service: Annotated[SessionService, Depends(get_session_service)],
    if_match: Annotated[str | None, Header(alias="If-Match")] = None,
) -> MessageResponse:
    result, etag = await service.post_message(
        session_id,
        payload,
        if_match=if_match,
    )
    response.headers["ETag"] = etag
    return result


@router.get(
    "/sessions/{session_id}/progress",
    response_model=ProgressResponse,
    dependencies=[Depends(require_session_access)],
)
async def get_progress(
    session_id: UUID,
    response: Response,
    service: Annotated[SessionService, Depends(get_session_service)],
) -> ProgressResponse:
    result, etag = await service.get_progress(session_id)
    response.headers["ETag"] = etag
    return result


@router.get(
    "/sessions/{session_id}/messages",
    response_model=HistoryResponse,
    dependencies=[Depends(require_session_access)],
)
async def get_messages(
    session_id: UUID,
    service: Annotated[SessionService, Depends(get_session_service)],
    cursor: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> HistoryResponse:
    return await service.get_history(session_id, cursor=cursor, limit=limit)
