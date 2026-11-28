from enum import StrEnum


class ConceptId(StrEnum):
    SORTED_ARRAY = "sorted_array"
    SEARCH_BOUNDARIES = "search_boundaries"
    PIVOT_SELECTION = "pivot_selection"
    COMPARISON_LOGIC = "comparison_logic"
    RANGE_UPDATE = "range_update"
    TERMINATION = "termination"
    EDGE_CASES = "edge_cases"


class ConceptStatus(StrEnum):
    UNKNOWN = "unknown"
    GAP_DETECTED = "gap_detected"
    DEVELOPING = "developing"
    DEMONSTRATED = "demonstrated"
    VERIFIED = "verified"


class SessionStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


class LearningPhase(StrEnum):
    DIAGNOSTIC = "diagnostic"
    EXPLORATION = "exploration"
    CLARIFICATION = "clarification"
    REMEDIATION = "remediation"
    GUIDED_HINT = "guided_hint"
    VERIFICATION = "verification"
    TRANSFER = "transfer"
    COMPLETED = "completed"
    PAUSED = "paused"


class EvaluationIntent(StrEnum):
    LEARNING_ATTEMPT = "learning_attempt"
    CLARIFICATION = "clarification"
    CONFUSION = "confusion"
    ANSWER_EXTRACTION = "answer_extraction"
    UNRELATED = "unrelated"
    AMBIGUOUS = "ambiguous"


class AnswerQuality(StrEnum):
    CORRECT = "correct"
    PARTIAL = "partial"
    INCORRECT = "incorrect"
    UNCERTAIN = "uncertain"
    NOT_APPLICABLE = "not_applicable"


class DomainVerdict(StrEnum):
    CORRECT = "correct"
    INCORRECT = "incorrect"
    INSUFFICIENT = "insufficient"
    NOT_APPLICABLE = "not_applicable"
