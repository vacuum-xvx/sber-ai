import asyncio
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

import pytest

from app.contracts.dialogue import SecurityEvent, TutorReply
from app.contracts.enums import ConceptId
from app.contracts.evaluation import Evaluation
from app.contracts.evidence import DomainEvidence
from app.contracts.questions import QuestionSpec
from app.contracts.session import SessionState, StudentMessage
from app.contracts.task import PublicTaskSpec, TaskSpec
from app.orchestration import TurnRunner


def message(state):
    return StudentMessage(
        session_id=state.session_id,
        message_id=uuid4(),
        client_message_id=uuid4(),
        message="Mock learner response",
    )


@pytest.fixture
def components():
    task = TaskSpec(
        public=PublicTaskSpec(task_id=uuid4(), statement="Test", array=[1], target=1),
        accepted_indices=[0],
        hidden_cases=[],
    )
    state = SessionState(session_id=uuid4(), task_id=task.task_id, task=task)
    bank = [
        QuestionSpec(
            id=f"{skill}-{variant}",
            concept_id=skill,
            hint_level=0,
            question_type="diagnostic",
            template="Mock question?",
            disclosure_tags=[variant],
        )
        for skill in ConceptId
        for variant in ("a", "b")
    ]
    evaluator = Mock()
    evaluator.evaluate_message = AsyncMock(
        return_value=Evaluation(
            intent="learning_attempt",
            answer_quality="correct",
            confidence=1,
            misconception=None,
        )
    )
    domain = Mock()
    domain.get_question_bank.return_value = bank
    firewall = Mock()
    firewall.render_safe_reply.side_effect = lambda action, state, bank: TutorReply(
        reply="Mock checked reply?",
        question_id=action.question_id,
    )
    return state, evaluator, domain, firewall, TurnRunner(evaluator, domain, firewall)


def test_first_question_is_checked_and_recorded(components):
    state, evaluator, domain, firewall, runner = components
    initial = state.model_copy(deep=True)
    result = asyncio.run(runner.initialize_session(state))
    assert state == initial
    assert result.next_state.revision == 0
    assert result.next_state.question_history == [result.reply.question_id]
    (entry,) = result.next_state.assistance_ledger
    assert entry.question_id == result.reply.question_id
    assert entry.concept_id == state.current_concept
    assert result.reply.reply == "Mock checked reply?"
    evaluator.evaluate_message.assert_not_called()
    domain.validate_attempt.assert_not_called()
    firewall.render_safe_reply.assert_called_once()


def test_redirect_rolls_back_progress_and_records_actual_question(components):
    state, evaluator, domain, firewall, runner = components
    state.recent_student_messages = [message(state) for _ in range(20)]
    state.revision = 17
    original = state.model_copy(deep=True)
    current = message(state)
    domain.validate_attempt.return_value = DomainEvidence(
        concept_id=state.current_concept,
        verdict="correct",
        evidence_ids=[current.message_id],
        reason_code="concept_verified",
    )
    fallback = domain.get_question_bank.return_value[1]
    firewall.render_safe_reply.side_effect = None
    firewall.render_safe_reply.return_value = TutorReply(
        question_id=fallback.id,
        reply="Mock fallback?",
        security=SecurityEvent(reason_code="test_redirect", redirected=True),
    )
    result = asyncio.run(runner.run_turn(current, state))
    recent = [*original.recent_student_messages[1:], current]
    assert (
        evaluator.evaluate_message.await_args.args[1].recent_student_messages == recent
    )
    assert domain.validate_attempt.call_args.args[1].recent_student_messages == recent
    updated = result.next_state
    assert state == original
    assert updated.recent_student_messages == recent
    assert updated.revision == 17
    assert updated.concepts == original.concepts
    assert updated.phase == original.phase
    assert updated.current_concept == original.current_concept
    assert updated.question_history == [fallback.id]
    (entry,) = updated.assistance_ledger
    assert (entry.question_id, entry.hint_level, entry.disclosure_tags) == (
        fallback.id,
        fallback.hint_level,
        fallback.disclosure_tags,
    )


def test_firewall_failure_leaves_caller_snapshot_intact(components):
    state, _, _, firewall, runner = components
    original = state.model_copy(deep=True)
    firewall.render_safe_reply.side_effect = RuntimeError("Mock firewall unavailable")
    with pytest.raises(RuntimeError):
        asyncio.run(runner.initialize_session(state))
    assert original == state


def test_binary_search_finishes_with_a_completion_message():
    from app.domains.binary_search.domain import BinarySearchDomain
    from app.security.firewall import QuestionFirewall

    async def play():
        domain = BinarySearchDomain()
        task = domain.generate_task(seed=17)
        state = SessionState(session_id=uuid4(), task_id=task.task_id, task=task)
        evaluator = Mock()
        evaluator.evaluate_message = AsyncMock(
            return_value=Evaluation(
                intent="learning_attempt",
                answer_quality="correct",
                confidence=1,
                misconception=None,
            )
        )
        runner = TurnRunner(evaluator, domain, QuestionFirewall())
        result = await runner.initialize_session(state)
        for text in (
            "Массив отсортирован по возрастанию",
            "Весь массив",
            "Начну с середины",
            "Сравню с целью",
            "Отброшу левую половину",
            "Интервал пуст",
            "Любой индекс",
            str(task.accepted_indices[0]) if task.accepted_indices else "Цели нет",
            "Пустой массив",
        ):
            student_message = message(state).model_copy(update={"message": text})
            result = await runner.run_turn(student_message, result.next_state)
        assert result.next_state.status == "completed"
        assert result.next_state.completion_evidence is not None
        assert result.reply.reply.endswith("Занятие завершено.")

    asyncio.run(play())
