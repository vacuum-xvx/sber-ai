from app.storage.errors import (
    IdempotencyConflictError,
    InvalidCursorError,
    RevisionConflictError,
    SessionNotActiveError,
    SessionNotFoundError,
    StorageError,
    StorageUnavailableError,
)


class AppError(Exception):
    def __init__(
        self,
        message: str,
        *,
        status_code: int,
        code: str,
        current_revision: int | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.current_revision = current_revision


class ValidationAppError(AppError):
    def __init__(self, message: str = "Некорректные входные данные") -> None:
        super().__init__(message, status_code=422, code="validation_error")


class SessionNotFoundAppError(AppError):
    def __init__(self, message: str = "Сессия не найдена") -> None:
        super().__init__(message, status_code=404, code="session_not_found")


class SessionNotActiveAppError(AppError):
    def __init__(
        self,
        message: str = "Сессия завершена или приостановлена",
    ) -> None:
        super().__init__(message, status_code=409, code="session_not_active")


class IdempotencyConflictAppError(AppError):
    def __init__(
        self,
        message: str = "Повтор ключа идемпотентности с другим сообщением",
    ) -> None:
        super().__init__(message, status_code=409, code="idempotency_conflict")


class RevisionConflictAppError(AppError):
    def __init__(self, current_revision: int, *, had_if_match: bool) -> None:
        status_code = 412 if had_if_match else 409
        message = (
            "Условие If-Match не выполнено"
            if had_if_match
            else "Сессия обновилась"
        )
        super().__init__(
            message,
            status_code=status_code,
            code="revision_conflict",
            current_revision=current_revision,
        )


class ServiceUnavailableAppError(AppError):
    def __init__(
        self,
        message: str = "Обязательный учебный модуль не подключён",
    ) -> None:
        super().__init__(message, status_code=503, code="service_unavailable")


DependencyUnavailableError = ServiceUnavailableAppError


class InternalAppError(AppError):
    def __init__(self, message: str = "Внутренняя ошибка сервера") -> None:
        super().__init__(message, status_code=500, code="internal_error")


def map_storage_error(exc: StorageError) -> AppError:
    if isinstance(exc, SessionNotFoundError):
        return SessionNotFoundAppError()
    if isinstance(exc, IdempotencyConflictError):
        return IdempotencyConflictAppError()
    if isinstance(exc, RevisionConflictError):
        return RevisionConflictAppError(
            exc.current_revision,
            had_if_match=exc.had_if_match,
        )
    if isinstance(exc, SessionNotActiveError):
        return SessionNotActiveAppError()
    if isinstance(exc, InvalidCursorError):
        return ValidationAppError("Некорректный курсор пагинации")
    if isinstance(exc, StorageUnavailableError):
        return ServiceUnavailableAppError("Хранилище временно недоступно")
    return InternalAppError()
