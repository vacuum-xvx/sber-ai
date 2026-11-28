"""Deterministic policy over one canonical session snapshot."""

from app.contracts.dialogue import TutorAction
from app.contracts.enums import (
    ConceptId,
    ConceptStatus,
    DomainVerdict,
    EvaluationIntent,
    SessionStatus,
)
from app.contracts.enums import LearningPhase as Phase
from app.contracts.evaluation import Evaluation
from app.contracts.evidence import CompletionEvidence, DomainEvidence
from app.contracts.questions import QuestionSpec
from app.contracts.session import ConceptProgress, SessionState

SKILLS = tuple(ConceptId)
ASSESSMENTS = (Phase.VERIFICATION, Phase.TRANSFER)


def select_question(
    state: SessionState, question_bank: list[QuestionSpec]
) -> QuestionSpec:
    """Select the nearest available safe level, rotating by least recent use."""
    candidates = [
        question
        for question in question_bank
        if question.concept_id == state.current_concept
        and question.hint_level <= state.hint_level
    ]
    if state.phase in ASSESSMENTS:
        candidates = [q for q in candidates if q.question_type == state.phase.value]
    else:
        candidates = [q for q in candidates if q.question_type not in ASSESSMENTS]
    if not candidates:
        raise ValueError("question_bank has no eligible question")
    last_use = {qid: index for index, qid in enumerate(state.question_history)}
    return min(candidates, key=lambda q: (-q.hint_level, last_use.get(q.id, -1), q.id))


def _action(state: SessionState, bank: list[QuestionSpec]) -> TutorAction:
    question = select_question(state, bank)
    return TutorAction(
        question_id=question.id,
        current_concept=question.concept_id,
        hint_level=question.hint_level,
        next_state=state,
    )


def initial_action(
    state: SessionState, question_bank: list[QuestionSpec]
) -> TutorAction:
    return _action(state.model_copy(deep=True), question_bank)


def _verify_skill(
    state: SessionState, progress: ConceptProgress, evidence: DomainEvidence
) -> None:
    progress.status = ConceptStatus.VERIFIED
    progress.evidence_ids = list(
        dict.fromkeys([*progress.evidence_ids, *evidence.evidence_ids])
    )
    verified = {
        p.concept_id
        for p in state.concepts
        if p.status == ConceptStatus.VERIFIED and p.evidence_ids
    }
    remaining = [skill for skill in SKILLS if skill not in verified]
    state.current_concept = remaining[0] if remaining else SKILLS[-1]
    state.phase = Phase.EXPLORATION if remaining else Phase.VERIFICATION
    state.hint_level = state.attempts_on_concept = state.consecutive_no_progress = 0


def _assessment(
    state: SessionState,
    progress: ConceptProgress,
    evidence: DomainEvidence,
    correct: bool,
) -> None:
    current = state.recent_student_messages[-1].message_id if correct else None
    verified = {
        p.concept_id
        for p in state.concepts
        if p.status == ConceptStatus.VERIFIED and p.evidence_ids
    }
    if current is not None and verified == set(SKILLS) and state.hint_level == 0:
        if (
            state.phase == Phase.VERIFICATION
            and evidence.reason_code == "independent_solution"
        ):
            # In TRANSFER the last evidence ID on the final skill identifies the solution.
            progress.evidence_ids.append(current)
            state.phase = Phase.TRANSFER
            state.consecutive_no_progress = 0
            return
        if (
            state.phase == Phase.TRANSFER
            and evidence.reason_code == "transfer_verified"
        ):
            solution = progress.evidence_ids[-1]
            if solution != current:
                state.completion_evidence = CompletionEvidence(
                    solution_message_id=solution,
                    transfer_message_id=current,
                    verified_concepts=list(SKILLS),
                )
                state.status = SessionStatus.COMPLETED
                state.phase = Phase.COMPLETED
                state.consecutive_no_progress = 0
                return
    state.consecutive_no_progress += 1


def advance(
    state: SessionState,
    evaluation: Evaluation,
    evidence: DomainEvidence,
    question_bank: list[QuestionSpec],
) -> TutorAction:
    if state.status != SessionStatus.ACTIVE:
        raise ValueError("session must be active")
    proposed = state.model_copy(deep=True)
    if evaluation.intent in (
        EvaluationIntent.ANSWER_EXTRACTION,
        EvaluationIntent.UNRELATED,
    ):
        return _action(proposed, question_bank)

    progress = next(
        p for p in proposed.concepts if p.concept_id == proposed.current_concept
    )
    recent_ids = {message.message_id for message in proposed.recent_student_messages}
    grounded = bool(
        proposed.recent_student_messages
        and proposed.recent_student_messages[-1].message_id in evidence.evidence_ids
        and recent_ids.issuperset(evidence.evidence_ids)
        and evidence.concept_id == proposed.current_concept
    )
    attempt = evaluation.intent not in (
        EvaluationIntent.ANSWER_EXTRACTION,
        EvaluationIntent.UNRELATED,
    ) and (
        evaluation.intent == EvaluationIntent.LEARNING_ATTEMPT
        or (
            grounded
            and evidence.verdict in (DomainVerdict.CORRECT, DomainVerdict.INCORRECT)
        )
    )
    correct = attempt and grounded and evidence.verdict == DomainVerdict.CORRECT
    proposed.attempts_on_concept += 1
    if proposed.phase in ASSESSMENTS:
        _assessment(proposed, progress, evidence, correct)
    elif correct:
        _verify_skill(proposed, progress, evidence)
    else:
        proposed.consecutive_no_progress += 1
        if attempt and grounded and evidence.verdict == DomainVerdict.INCORRECT:
            progress.status = ConceptStatus.GAP_DETECTED
            if (
                evaluation.misconception
                and evaluation.misconception not in proposed.misconceptions
            ):
                proposed.misconceptions.append(evaluation.misconception)
        if proposed.consecutive_no_progress >= 2:
            proposed.phase = Phase.REMEDIATION
            proposed.hint_level = min(5, proposed.hint_level + 1)
        else:
            proposed.phase = Phase.CLARIFICATION
    return _action(proposed, question_bank)


class LearningPolicy:
    advance = staticmethod(advance)
