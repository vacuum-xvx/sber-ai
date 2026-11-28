from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.contracts.api import PostMessageRequest, SessionResponse
from app.contracts.protocols import TurnRunner
from app.contracts.session import SessionState
from app.contracts.task import PublicTaskSpec, TaskSpec


def test_shared_contracts() -> None:
    task = TaskSpec(
        public=PublicTaskSpec(task_id=uuid4(), statement="Найди значение", array=[3, 5], target=5),
        accepted_indices=[1],
        hidden_cases=[],
    )
    state = SessionState(session_id=uuid4(), task_id=task.task_id, task=task)
    assert SessionState.model_validate_json(state.model_dump_json()) == state
    assert len(state.concepts) == 7
    assert callable(TurnRunner.run_turn)
    assert "accepted_indices" not in str(SessionResponse.model_json_schema())


@pytest.mark.parametrize(
    "message_id,message", [("bad", "текст"), (uuid4(), " "), (uuid4(), "x" * 4001)]
)
def test_invalid_post_message(message_id, message) -> None:
    with pytest.raises(ValidationError):
        PostMessageRequest(client_message_id=message_id, message=message)


def test_extra_fields_forbidden() -> None:
    with pytest.raises(ValidationError):
        PostMessageRequest(client_message_id=uuid4(), message="вопрос", revision=0)
