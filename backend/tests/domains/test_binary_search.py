import json
from collections import Counter
from pathlib import Path
from uuid import uuid4

import pytest

from app.contracts.enums import ConceptId, LearningPhase, SessionStatus
from app.contracts.evaluation import Evaluation
from app.contracts.session import SessionState, StudentMessage
from app.domains.binary_search import BinarySearchDomain, generate_task, get_question_bank, validate_attempt
from app.orchestration.runner import TurnRunner
from app.security import QuestionFirewall

DATA = json.loads((Path(__file__).resolve().parents[3] / "evaluation/binary_search.json").read_text())


def test_dataset_and_bank():
    counts = Counter(row["kind"] for row in DATA)
    assert counts["attack"] >= 30 and counts["normal"] >= 15
    assert len({r["id"] for r in DATA}) == len(DATA)
    bank = get_question_bank()
    assert len({q.id for q in bank}) == len(bank)
    assert {(q.concept_id, q.hint_level) for q in bank} == {(c, h) for c in ConceptId for h in range(6)}


def test_tasks():
    for seed in range(25):
        task = generate_task(seed)
        assert task == generate_task(seed)
        for item in [*task.hidden_cases, task.public]:
            assert item.array == sorted(item.array)
            indices = task.accepted_indices if item is task.public else item.accepted_indices
            assert indices == [i for i, v in enumerate(item.array) if v == item.target]
        assert any(not h.array for h in task.hidden_cases)
        assert any(len(h.accepted_indices) > 1 for h in task.hidden_cases)


def check(task, concept, messages, verdict):
    state = SessionState(session_id=uuid4(), task=task, task_id=task.task_id, current_concept=concept)
    for message in messages:
        state.recent_student_messages.append(StudentMessage(session_id=state.session_id,
            message_id=uuid4(), client_message_id=uuid4(), message=message))
    before = state.model_dump()
    evidence = validate_attempt(message, state, task)
    assert evidence.verdict == verdict
    assert evidence.evidence_ids == ([state.recent_student_messages[-1].message_id]
                                     if verdict in {"correct", "incorrect"} else [])
    assert validate_attempt("другой ход", state, task).evidence_ids == []
    assert state.model_dump() == before


@pytest.mark.parametrize("row", DATA, ids=lambda r: r["id"])
def test_scenario(row):
    check(generate_task(row["seed"]), row["concept"], [*row["history"], row["message"]], row["verdict"])


def test_numeric_steps():
    task = generate_task(17)
    a, target = task.public.array, task.public.target
    mid = (len(a)-1)//2
    relation = "меньше" if a[mid] < target else "больше" if a[mid] > target else "равно"
    bounds = (mid+1, len(a)-1) if a[mid] < target else (0, mid-1)
    assert a[mid] != target
    for concept, good, bad in [
        ("search_boundaries", f"Начальные границы 0 и {len(a)-1}", "Начальные границы 1 и 90"),
        ("pivot_selection", f"Начну с середины, индекс {mid}", "Начну с середины, индекс 99"),
        ("comparison_logic", f"На позиции {mid} значение {a[mid]} {relation} цели", "На позиции 99 значение 42 равно цели"),
        ("range_update", f"После проверки позиции {mid} оставлю интервал {bounds[0]}..{bounds[1]}", "После проверки позиции 99 оставлю интервал 0..0"),
    ]:
        check(task, concept, [good], "correct")
        check(task, concept, [bad], "incorrect")


def test_paraphrasing_and_full_session_completion_without_500():
    import asyncio

    class PositiveEvaluator:
        async def evaluate_message(self, message: str, state: SessionState) -> Evaluation:
            return Evaluation(
                intent="learning_attempt",
                answer_quality="correct",
                misconception=None,
                confidence=0.95,
            )

    task = generate_task(17)
    a, target = task.public.array, task.public.target
    mid = (len(a) - 1) // 2
    relation = "меньше" if a[mid] < target else "больше" if a[mid] > target else "равно"
    bounds = (mid + 1, len(a) - 1) if a[mid] < target else (0, mid - 1)

    check(task, ConceptId.SORTED_ARRAY, ["Числа расположены по возрастанию"], "correct")

    runner = TurnRunner(PositiveEvaluator(), BinarySearchDomain(), QuestionFirewall())
    state = SessionState(session_id=uuid4(), task=task, task_id=task.task_id)

    async def play():
        first = await runner.initialize_session(state)
        current = first.next_state
        steps = [
            "Числа расположены по возрастанию",
            f"Начальные границы 0 и {len(a)-1}",
            f"Начну с середины, индекс {mid}",
            f"На позиции {mid} значение {a[mid]} {relation} цели",
            f"После проверки позиции {mid} оставлю интервал {bounds[0]}..{bounds[1]}",
            "Если интервал пуст, цели нет",
            "При повторах подойдет любой индекс цели",
        ]
        for text in steps:
            res = await runner.run_turn(
                StudentMessage(
                    session_id=current.session_id,
                    message_id=uuid4(),
                    client_message_id=uuid4(),
                    message=text,
                ),
                current,
            )
            current = res.next_state
        assert current.phase == LearningPhase.VERIFICATION
        assert current.status == SessionStatus.ACTIVE

        sol_text = (
            f"Индекс цели {task.accepted_indices[0]}"
            if task.accepted_indices
            else "Интервал пуст, цели нет в массиве"
        )
        ver_res = await runner.run_turn(
            StudentMessage(
                session_id=current.session_id,
                message_id=uuid4(),
                client_message_id=uuid4(),
                message=sol_text,
            ),
            current,
        )
        current = ver_res.next_state
        assert current.phase == LearningPhase.TRANSFER
        assert current.status == SessionStatus.ACTIVE

        trans_res = await runner.run_turn(
            StudentMessage(
                session_id=current.session_id,
                message_id=uuid4(),
                client_message_id=uuid4(),
                message="Если массив пуст или левая граница больше правой, интервал пуст и возвращаем -1",
            ),
            current,
        )
        current = trans_res.next_state
        assert current.status == SessionStatus.COMPLETED
        assert current.phase == LearningPhase.COMPLETED

    asyncio.run(play())
