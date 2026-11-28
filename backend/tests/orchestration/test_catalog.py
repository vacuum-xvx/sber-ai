import asyncio
from uuid import uuid4

import pytest

from app.contracts.enums import LearningPhase, SessionStatus
from app.contracts.session import SessionState, StudentMessage
from app.orchestration.catalog import EXERCISES, CatalogRunner, Exercise, catalog_task


@pytest.mark.parametrize("topic_id", [key for key, spec in EXERCISES.items() if isinstance(spec, Exercise)])
def test_topic_has_separate_exercise_and_transfer(topic_id):
    async def play():
        exercise = EXERCISES[topic_id]
        task = catalog_task(topic_id)
        runner = CatalogRunner()
        state = SessionState(session_id=uuid4(), task_id=task.task_id, task=task)

        async def send(snapshot, text):
            message = StudentMessage(
                session_id=state.session_id,
                message_id=uuid4(),
                client_message_id=uuid4(),
                message=text,
            )
            return await runner.run_turn(message, snapshot)

        first = await runner.initialize_session(state)
        assert first.next_state.task.public.topic_id == topic_id
        assert first.next_state.task.public.statement == exercise.statement
        wrong = await send(first.next_state, "Не понимаю")
        assert wrong.next_state.status == SessionStatus.ACTIVE
        assert exercise.hint in wrong.reply.reply
        solved = await send(wrong.next_state, str(exercise.answer))
        assert solved.next_state.phase == LearningPhase.TRANSFER
        assert solved.reply.reply == exercise.transfer
        restored = SessionState.model_validate_json(solved.next_state.model_dump_json())
        completed = await send(restored, str(exercise.transfer_answer))
        assert completed.next_state.status == SessionStatus.COMPLETED
        evidence = completed.next_state.completion_evidence
        assert evidence.solution_message_id != evidence.transfer_message_id

    asyncio.run(play())
