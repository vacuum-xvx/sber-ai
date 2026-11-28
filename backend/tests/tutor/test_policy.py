from uuid import uuid4

import pytest

from app.contracts.enums import ConceptId, ConceptStatus, LearningPhase, SessionStatus
from app.contracts.evaluation import Evaluation
from app.contracts.evidence import DomainEvidence
from app.contracts.questions import QuestionSpec
from app.contracts.session import SessionState, StudentMessage
from app.contracts.task import PublicTaskSpec, TaskSpec
from app.tutor import advance


@pytest.fixture
def state():
    task = TaskSpec(
        public=PublicTaskSpec(task_id=uuid4(), statement="Test", array=[2], target=2),
        accepted_indices=[0],
        hidden_cases=[],
    )
    return SessionState(session_id=uuid4(), task_id=task.task_id, task=task)


@pytest.fixture
def bank():
    return [
        QuestionSpec(
            id=f"{concept}-{hint}-{kind}",
            concept_id=concept,
            hint_level=hint,
            question_type=kind,
            template="Mock question?",
            disclosure_tags=[],
        )
        for concept in ConceptId
        for hint in range(6)
        for kind in ("diagnostic", "verification", "transfer", "remediation")
    ]


def student_turn(
    state,
    bank,
    reason="concept_verified",
    intent="learning_attempt",
    verdict="correct",
    evidence_source="current",
):
    message = StudentMessage(
        session_id=state.session_id,
        message_id=uuid4(),
        client_message_id=uuid4(),
        message="Mock attempt",
    )
    snapshot = state.model_copy(deep=True)
    snapshot.recent_student_messages.append(message)
    evaluation = Evaluation(
        intent=intent, answer_quality="correct", confidence=1, misconception=None
    )
    ids = {"current": [message.message_id], "absent": [], "foreign": [uuid4()]}
    evidence = DomainEvidence(
        concept_id=state.current_concept,
        verdict=verdict,
        evidence_ids=ids[evidence_source],
        reason_code=reason,
    )
    before = snapshot.model_copy(deep=True)
    action = advance(snapshot, evaluation, evidence, bank)
    assert snapshot == before
    assert action == advance(snapshot, evaluation, evidence, bank)
    return action.next_state, message.message_id


def test_extraction_preserves_learning_state_even_with_positive_evidence(state, bank):
    state.hint_level = 2
    state.attempts_on_concept = 3
    result, _ = student_turn(state, bank, intent="answer_extraction")
    assert result.hint_level == state.hint_level
    assert result.current_concept == state.current_concept
    assert result.concepts == state.concepts
    assert result.completion_evidence is None


@pytest.mark.parametrize(
    "verdict,source",
    [
        ("insufficient", "current"),
        ("correct", "foreign"),
        ("correct", "absent"),
    ],
)
def test_llm_approval_alone_cannot_verify_skill(state, bank, verdict, source):
    result, _ = student_turn(state, bank, verdict=verdict, evidence_source=source)
    assert result.current_concept == state.current_concept
    assert all(c.status != ConceptStatus.VERIFIED for c in result.concepts)


def test_solution_and_transfer_require_separate_domain_confirmed_turns(state, bank):
    for _ in ConceptId:
        state, _ = student_turn(state, bank)
    assert state.phase == LearningPhase.VERIFICATION
    assert all(c.status == ConceptStatus.VERIFIED for c in state.concepts)
    premature, _ = student_turn(state, bank, reason="transfer_verified")
    assert premature.status == SessionStatus.ACTIVE
    assert premature.phase != LearningPhase.TRANSFER
    state, solution_id = student_turn(state, bank, reason="independent_solution")
    assert state.phase == LearningPhase.TRANSFER
    assert state.status == SessionStatus.ACTIVE
    invalid, _ = student_turn(
        state, bank, reason="transfer_verified", evidence_source="foreign"
    )
    assert invalid.status == SessionStatus.ACTIVE
    completed, transfer_id = student_turn(state, bank, reason="transfer_verified")
    assert completed.status == SessionStatus.COMPLETED
    assert completed.completion_evidence.solution_message_id == solution_id
    assert completed.completion_evidence.transfer_message_id == transfer_id
    assert set(completed.completion_evidence.verified_concepts) == set(ConceptId)


def test_repeated_errors_enter_remediation_and_bound_support(state, bank):
    levels = []
    for _ in range(9):
        state, _ = student_turn(state, bank, verdict="incorrect")
        levels.append(state.hint_level)
    assert state.phase == LearningPhase.REMEDIATION
    assert state.current_concept == ConceptId.SORTED_ARRAY
    assert levels == [0, 1, 2, 3, 4, 5, 5, 5, 5]
    assert state.consecutive_no_progress == 9
    resumed, _ = student_turn(state, bank)
    assert resumed.current_concept == ConceptId.SEARCH_BOUNDARIES
    assert resumed.consecutive_no_progress == resumed.hint_level == 0
