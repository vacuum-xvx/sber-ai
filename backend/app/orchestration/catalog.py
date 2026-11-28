"""Self-contained practice sessions for the supplemental catalog topics."""

import re
from dataclasses import dataclass
from uuid import uuid4

from app.contracts.dialogue import TurnResult, TutorReply
from app.contracts.enums import ConceptId, LearningPhase, SessionStatus
from app.contracts.evidence import CompletionEvidence
from app.contracts.session import AssistanceEntry, SessionState, StudentMessage
from app.contracts.task import PublicTaskSpec, TaskSpec
from app.orchestration.course_exercises import COURSE_EXERCISES


@dataclass(frozen=True)
class Exercise:
    statement: str
    answer: int
    hint: str
    transfer: str
    transfer_answer: int


EXERCISES = {
    "task-linked-list": Exercise(
        "В цепочке $A \\to B \\to C \\to D$ вставили X между B и C. Сколько узлов доступно из A?",
        5,
        "Какие узлы ты посетишь, если начнёшь с A и будешь идти по ссылкам?",
        "В цепочке $P \\to Q \\to R$ обошли Q, направив ссылку из P на R. Сколько узлов теперь доступно из P?",
        2,
    ),
    "task-quicksort": Exercise(
        "При разбиении $[7, 2, 9, 4, 1]$ вокруг опорного 4 сколько элементов строго меньше опорного?",
        2,
        "Какое сравнение нужно выполнить для каждого элемента?",
        "При разбиении $[8, 3, 6, 1, 5]$ вокруг 6 сколько элементов строго меньше опорного?",
        3,
    ),
    "task-graphs-dfs-bfs": Exercise(
        "Граф содержит рёбра A–B, A–C, B–D, C–E, E–F. Сколько рёбер в кратчайшем пути $A \\to F$?",
        3,
        "Как разбить вершины на слои по расстоянию от A?",
        "В графе с рёбрами A–B, B–C, A–D, D–C, C–E, D–E сколько рёбер в кратчайшем пути $A \\to E$?",
        2,
    ),
    "task-newton-second": Exercise(
        "На тело массой $4\\,\\text{кг}$ действуют противоположные силы $20\\,\\text{Н}$ и $8\\,\\text{Н}$. Каков модуль ускорения в м/с²?",
        3,
        "Как найти результирующую силу, если силы направлены противоположно?",
        "На тело массой $3\\,\\text{кг}$ действуют противоположные силы $18\\,\\text{Н}$ и $6\\,\\text{Н}$. Каков модуль ускорения в м/с²?",
        4,
    ),
    "task-momentum": Exercise(
        "Тележки массой $2\\,\\text{кг}$ и $3\\,\\text{кг}$ движутся навстречу со скоростями 8 и $2\\,\\text{м}/\\text{с}$ соответственно. Каков модуль суммарного импульса в кг·м/с?",
        10,
        "Какие знаки будут у импульсов в выбранном направлении оси?",
        "Тележки массой $4\\,\\text{кг}$ и $2\\,\\text{кг}$ движутся навстречу со скоростями 5 и $3\\,\\text{м}/\\text{с}$ соответственно. Каков модуль суммарного импульса в кг·м/с?",
        14,
    ),
    "task-limit": Exercise(
        "Чему равен предел $\\displaystyle\\lim_{x\\to3}\\frac{x^2-9}{x-3}$?",
        6,
        "Как переписать числитель в виде произведения?",
        "Чему равен предел $\\displaystyle\\lim_{x\\to4}\\frac{x^2-16}{x-4}$?",
        8,
    ),
    "task-integration": Exercise(
        "Вычисли определённый интеграл $\\displaystyle\\int_1^3 2x\\,dx$.",
        8,
        "Какую функцию можно продифференцировать, чтобы получить подынтегральное выражение?",
        "Вычисли определённый интеграл $\\displaystyle\\int_1^2 3x^2\\,dx$.",
        7,
    ),
}


EXERCISES.update(
    {topic_id: Exercise(*values) for topic_id, values in COURSE_EXERCISES.items()}
)


def catalog_task(topic_id: str) -> TaskSpec:
    return TaskSpec(
        public=PublicTaskSpec(
            task_id=uuid4(),
            topic_id=topic_id,
            statement=EXERCISES[topic_id].statement,
            array=[],
            target=0,
        ),
        accepted_indices=[],
        hidden_cases=[],
    )


class CatalogRunner:
    async def initialize_session(self, state: SessionState) -> TurnResult:
        return self._reply(
            state,
            "initial",
            "Как ты начнёшь решать задачу? Когда получишь результат, введи целое число.",
        )

    async def run_turn(
        self, message: StudentMessage, state: SessionState
    ) -> TurnResult:
        state = state.model_copy(deep=True)
        state.recent_student_messages = [*state.recent_student_messages[-19:], message]
        exercise = EXERCISES[state.task.public.topic_id]
        transfer = state.phase == LearningPhase.TRANSFER
        answer = exercise.transfer_answer if transfer else exercise.answer
        if (
            re.fullmatch(r"[+-]?[0-9]{1,12}", message.message)
            and int(message.message) == answer
        ):
            if transfer:
                state.completion_evidence = CompletionEvidence(
                    solution_message_id=state.concepts[0].evidence_ids[0],
                    transfer_message_id=message.message_id,
                    verified_concepts=[],
                )
                state.phase = LearningPhase.COMPLETED
                state.status = SessionStatus.COMPLETED
                return self._reply(
                    state, "completed", "Ответ верный. Занятие завершено."
                )
            # Retain the solution ID in the snapshot across repeated transfer attempts.
            state.concepts[0].evidence_ids = [message.message_id]
            state.phase = LearningPhase.TRANSFER
            return self._reply(state, "transfer", exercise.transfer)
        if transfer:
            return self._reply(
                state,
                "retry-transfer",
                f"{exercise.transfer} Проверь промежуточные шаги и введи целое число.",
            )
        return self._reply(
            state,
            "hint",
            f"{exercise.hint} Когда получишь результат, введи целое число.",
        )

    @staticmethod
    def _reply(state: SessionState, question_id: str, text: str) -> TurnResult:
        state.question_history.append(question_id)
        state.assistance_ledger.append(
            AssistanceEntry(
                question_id=question_id,
                concept_id=ConceptId.SORTED_ARRAY,
                hint_level=0,
                disclosure_tags=[],
            )
        )
        return TurnResult(
            next_state=state, reply=TutorReply(reply=text, question_id=question_id)
        )
