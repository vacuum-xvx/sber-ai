import asyncio
import os
from uuid import UUID

import pytest

from app.ai import create_evaluator
from app.config import Settings
from app.contracts.enums import EvaluationIntent
from app.contracts.session import SessionState


@pytest.mark.skipif(
    os.getenv("APORIA_TEST_LIVE_GIGACHAT") != "1",
    reason="live GigaChat requires credentials and explicit opt-in",
)
def test_live_gigachat_classifies_a_binary_search_attempt():
    settings = Settings(_env_file=None, llm_provider="gigachat")
    evaluator = create_evaluator(settings)
    state = SessionState(
        session_id=UUID(int=1),
        task_id=UUID(int=2),
        task={
            "public": {
                "task_id": UUID(int=2),
                "statement": "Найди позицию числа 8.",
                "array": [1, 5, 8, 12],
                "target": 8,
            },
            "accepted_indices": [2],
            "hidden_cases": [],
        },
    )

    result = asyncio.run(
        evaluator.evaluate_message(
            "Числа идут по возрастанию, от меньшего к большему.", state
        )
    )

    assert result.intent == EvaluationIntent.LEARNING_ATTEMPT
    assert result.confidence > 0
