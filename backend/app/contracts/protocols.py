from typing import Protocol

from .dialogue import TurnResult, TutorAction, TutorReply
from .evaluation import Evaluation
from .evidence import DomainEvidence
from .questions import QuestionSpec
from .session import SessionState, StudentMessage
from .task import TaskSpec


class Evaluator(Protocol):
    async def evaluate_message(self, message: str, state: SessionState) -> Evaluation: ...


class Domain(Protocol):
    def generate_task(self, seed: int | None = None) -> TaskSpec: ...

    def get_question_bank(self) -> list[QuestionSpec]: ...

    def validate_attempt(self, message: str, state: SessionState, task: TaskSpec) -> DomainEvidence: ...


class LearningPolicy(Protocol):
    def advance(
        self,
        state: SessionState,
        evaluation: Evaluation,
        evidence: DomainEvidence,
        question_bank: list[QuestionSpec],
    ) -> TutorAction: ...


class SocraticFirewall(Protocol):
    def render_safe_reply(
        self, action: TutorAction, state: SessionState, question_bank: list[QuestionSpec]
    ) -> TutorReply: ...


class TurnRunner(Protocol):
    async def initialize_session(self, state: SessionState) -> TurnResult: ...

    async def run_turn(self, message: StudentMessage, state: SessionState) -> TurnResult: ...
