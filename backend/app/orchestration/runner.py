from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from app.contracts.dialogue import TurnResult, TutorAction
from app.contracts.enums import SessionStatus
from app.contracts.evaluation import Evaluation
from app.contracts.evidence import DomainEvidence
from app.contracts.protocols import Domain, Evaluator, SocraticFirewall
from app.contracts.questions import QuestionSpec
from app.contracts.session import AssistanceEntry, SessionState, StudentMessage
from app.tutor.policy import advance, initial_action


class _Turn(TypedDict, total=False):
    state: SessionState
    message: StudentMessage
    bank: list[QuestionSpec]
    evaluation: Evaluation
    evidence: DomainEvidence
    action: TutorAction
    result: TurnResult


class TurnRunner:
    def __init__(
        self, evaluator: Evaluator, domain: Domain, firewall: SocraticFirewall
    ):
        self.evaluator = evaluator
        self.domain = domain
        self.firewall = firewall
        graph = StateGraph(_Turn)
        graph.add_node("prepare", self._prepare)
        graph.add_node("initial", self._initial)
        graph.add_node("evaluate", self._evaluate)
        graph.add_node("validate", self._validate)
        graph.add_node("decide", self._decide)
        graph.add_node("render", self._render)
        graph.add_edge(START, "prepare")
        graph.add_conditional_edges(
            "prepare",
            lambda t: "evaluate" if "message" in t else "initial",
            ["evaluate", "initial"],
        )
        graph.add_edge("initial", "render")
        graph.add_edge("evaluate", "validate")
        graph.add_edge("validate", "decide")
        graph.add_edge("decide", "render")
        graph.add_edge("render", END)
        self._graph = graph.compile()

    async def initialize_session(self, state: SessionState) -> TurnResult:
        if state.revision or state.question_history or state.recent_student_messages:
            raise ValueError("Initialization requires a fresh session")
        result = await self._graph.ainvoke({"state": state})
        return result["result"]

    async def run_turn(
        self, message: StudentMessage, state: SessionState
    ) -> TurnResult:
        if message.session_id != state.session_id:
            raise ValueError("Message belongs to another session")
        result = await self._graph.ainvoke({"state": state, "message": message})
        return result["result"]

    def _prepare(self, turn: _Turn) -> dict:
        state = turn["state"].model_copy(deep=True)
        if state.status != SessionStatus.ACTIVE:
            raise ValueError("Session must be active")
        if "message" in turn:
            state.recent_student_messages = [
                *state.recent_student_messages[-19:],
                turn["message"],
            ]
        bank = self.domain.get_question_bank()
        if not bank or len({q.id for q in bank}) != len(bank):
            raise ValueError("Question bank must contain unique question IDs")
        return {"state": state, "bank": bank}

    def _initial(self, turn: _Turn) -> dict:
        return {"action": initial_action(turn["state"], turn["bank"])}

    async def _evaluate(self, turn: _Turn) -> dict:
        evaluation = await self.evaluator.evaluate_message(
            turn["message"].message, turn["state"].model_copy(deep=True)
        )
        return {"evaluation": evaluation}

    def _validate(self, turn: _Turn) -> dict:
        state = turn["state"].model_copy(deep=True)
        evidence = self.domain.validate_attempt(
            turn["message"].message, state, state.task
        )
        return {"evidence": evidence}

    def _decide(self, turn: _Turn) -> dict:
        return {
            "action": advance(
                turn["state"], turn["evaluation"], turn["evidence"], turn["bank"]
            )
        }

    def _render(self, turn: _Turn) -> dict:
        action = turn["action"]
        reply = self.firewall.render_safe_reply(
            action.model_copy(deep=True),
            turn["state"].model_copy(deep=True),
            turn["bank"],
        )
        shown = next((q for q in turn["bank"] if q.id == reply.question_id), None)
        if shown is None:
            raise ValueError("Firewall returned unknown question ID")
        redirected = reply.security and reply.security.redirected
        accepted = not redirected and reply.question_id == action.question_id
        state = (action.next_state if accepted else turn["state"]).model_copy(deep=True)
        state.question_history.append(shown.id)
        state.assistance_ledger.append(
            AssistanceEntry(
                question_id=shown.id,
                concept_id=shown.concept_id,
                hint_level=shown.hint_level,
                disclosure_tags=shown.disclosure_tags,
            )
        )
        return {"result": TurnResult(next_state=state, reply=reply)}
