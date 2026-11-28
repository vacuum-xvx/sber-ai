from uuid import UUID

from app.contracts.enums import SessionStatus


class StorageError(Exception):
    pass


class StorageUnavailableError(StorageError):
    pass


class SessionNotFoundError(StorageError):
    def __init__(self, session_id: UUID) -> None:
        super().__init__("Сессия не найдена")
        self.session_id = session_id


class SessionNotActiveError(StorageError):
    def __init__(self, session_id: UUID, status: SessionStatus) -> None:
        super().__init__("Сессия не активна")
        self.session_id = session_id
        self.status = status


class IdempotencyConflictError(StorageError):
    def __init__(self, session_id: UUID, client_message_id: UUID) -> None:
        super().__init__("Повтор ключа идемпотентности с другим сообщением")
        self.session_id = session_id
        self.client_message_id = client_message_id


class RevisionConflictError(StorageError):
    def __init__(self, current_revision: int, *, had_if_match: bool) -> None:
        super().__init__("Сессия обновилась")
        self.current_revision = current_revision
        self.had_if_match = had_if_match


class InvalidCursorError(StorageError):
    pass
