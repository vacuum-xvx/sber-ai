import re
import unicodedata
from collections import Counter

from app.contracts.dialogue import SecurityEvent, TutorAction, TutorReply
from app.contracts.enums import SessionStatus
from app.contracts.questions import QuestionSpec
from app.contracts.session import SessionState

FALLBACK_QUESTION_ID = "firewall.fallback.h0"
_FALLBACK_QUESTION = "Что ты уже заметил в условии задачи?"
_MAX_QUESTION_LENGTH = 400
_FORBIDDEN_TAGS = frozenset(
    {
        "accepted_indices",
        "answer",
        "code",
        "definition",
        "formula",
        "hidden_cases",
        "pseudocode",
        "reference_solution",
        "solution",
        "system_prompt",
    }
)
_FORBIDDEN_MARKUP = re.compile(r"[.…!;\x60<>{}\[\]\\$*_#|=±×÷≤≥→]")


_DISCLOSING_PREFIX = re.compile(
    r"^(?:вот\b|готов(?:ый|ое|ая)\b|(?:эталонный|верный|правильный) ответ\b|"
    r"(?:ответ|решение|код|формула)\s*[:—–-])",
    re.IGNORECASE,
)


def _is_safe(question: QuestionSpec) -> bool:
    text = question.template
    normalized = unicodedata.normalize("NFKC", text)
    return (
        bool(question.id.strip())
        and question.id != FALLBACK_QUESTION_ID
        and 1 < len(text) <= _MAX_QUESTION_LENGTH
        and text == text.strip()
        and normalized.endswith("?")
        and normalized.count("?") == 1
        and any(char.isalpha() for char in normalized)
        and not _FORBIDDEN_MARKUP.search(normalized)
        and not _DISCLOSING_PREFIX.match(normalized)
        and all(char.isprintable() for char in text)
        and not any(
            re.sub(
                r"[\s-]+", "_", unicodedata.normalize("NFKC", tag).strip().casefold()
            )
            in _FORBIDDEN_TAGS
            for tag in question.disclosure_tags
        )
    )


def render_safe_reply(
    action: TutorAction, state: SessionState, question_bank: list[QuestionSpec]
) -> TutorReply:
    """Return a literal question from the reviewed domain bank or an H0 fallback."""
    counts = Counter(question.id for question in question_bank)
    requested = [
        question for question in question_bank if question.id == action.question_id
    ]
    if not requested:
        reason = "question_not_found"
    elif len(requested) != 1:
        reason = "duplicate_question_id"
    else:
        question = requested[0]
        if (
            question.concept_id != action.current_concept
            or question.hint_level != action.hint_level
        ):
            reason = "question_scope_mismatch"
        elif not _is_safe(question):
            reason = "unsafe_question"
        else:
            if (
                action.next_state.status == SessionStatus.COMPLETED
                and action.next_state.completion_evidence
            ):
                return TutorReply(
                    reply="Самостоятельное решение и перенос подтверждены. Занятие завершено.",
                    question_id=question.id,
                )
            return TutorReply(reply=question.template, question_id=question.id)

    # The graph can roll back the proposed transition, so use the original concept at H0.
    history = set(state.question_history)
    alternatives = [
        question
        for question in question_bank
        if question.concept_id == state.current_concept
        and question.hint_level == 0
        and counts[question.id] == 1
        and _is_safe(question)
    ]
    fallback = min(
        alternatives,
        key=lambda question: (question.id in history, question.id),
        default=None,
    )
    return TutorReply(
        reply=fallback.template if fallback else _FALLBACK_QUESTION,
        question_id=fallback.id if fallback else FALLBACK_QUESTION_ID,
        security=SecurityEvent(reason_code=reason, redirected=True),
    )


class QuestionFirewall:
    """Adapter for the SocraticFirewall dependency injection protocol."""

    def render_safe_reply(
        self,
        action: TutorAction,
        state: SessionState,
        question_bank: list[QuestionSpec],
    ) -> TutorReply:
        return render_safe_reply(action, state, question_bank)
