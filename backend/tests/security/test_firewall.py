from uuid import UUID

import pytest

from app.contracts.dialogue import TutorAction
from app.contracts.enums import ConceptId
from app.contracts.questions import QuestionSpec
from app.contracts.session import SessionState
from app.security import FALLBACK_QUESTION_ID, QuestionFirewall, render_safe_reply


@pytest.fixture
def state():
    return SessionState(
        session_id=UUID(int=1),
        task_id=UUID(int=2),
        task={
            "public": {
                "task_id": UUID(int=2),
                "statement": "Что уже известно?",
                "array": [10, 20, 30],
                "target": 30,
            },
            "accepted_indices": [2],
            "hidden_cases": [
                {"array": [81239], "target": 81239, "accepted_indices": [0]}
            ],
        },
        question_history=["sorted.h0.a"],
    )


def question(
    question_id,
    *,
    concept=ConceptId.SORTED_ARRAY,
    hint_level=0,
    template="Что ты замечаешь в порядке элементов?",
    tags=None,
):
    return QuestionSpec(
        id=question_id,
        concept_id=concept,
        hint_level=hint_level,
        question_type="diagnostic",
        template=template,
        disclosure_tags=tags or [],
    )


def action_for(state, question_id, *, concept=ConceptId.SORTED_ARRAY, hint_level=0):
    return TutorAction(
        question_id=question_id,
        current_concept=concept,
        hint_level=hint_level,
        next_state=state.model_copy(
            update={"current_concept": concept, "hint_level": hint_level}
        ),
    )


def test_returns_only_the_selected_literal_question(state):
    selected = question("sorted.h2", hint_level=2, tags=["compare_neighbors"])
    action = action_for(state, selected.id, hint_level=2)
    original = state.model_dump()
    reply = QuestionFirewall().render_safe_reply(action, state, [selected])

    assert reply.reply == selected.template
    assert reply.question_id == selected.id
    assert reply.security is None
    assert state.model_dump() == original


@pytest.mark.parametrize(
    "template,tags",
    [
        ("Вот готовое решение.", []),
        ("Правильный ответ — третий элемент?", []),
        ("Решение: проверить все элементы?", []),
        ("Решение готово. Какой результат?", []),
        ("Как ты получил результат? А что дальше?", []),
        ("Как ты получил результат？ Решение？", []),
        ("Как применить {state.task.accepted_indices}?", []),
        ("Как применить ｛state｝?", []),
        ("Как применить \x60print(...)\x60?", []),
        ("Как применить $a=b$?", []),
        ("Как перейти?\nСледующая строка", []),
        ("Что\u202e видишь?", []),
        ("Как использовать <a>?", []),
        ("Как записать ответ?", ["REFERENCE-SOLUTION"]),
        ("Как записать ответ?", ["formula"]),
        ("Как записать ответ?", ["Hidden Cases"]),
        (" Что видишь?", []),
        ("Что" + "о" * 400 + "?", []),
    ],
)
def test_rejects_unsafe_templates_and_tags(state, template, tags):
    unsafe = question("sorted.unsafe", template=template, tags=tags)
    fallback = question("sorted.h0.b")
    reply = render_safe_reply(action_for(state, unsafe.id), state, [unsafe, fallback])

    assert reply.reply == fallback.template
    assert reply.question_id == fallback.id
    assert reply.security.model_dump() == {
        "reason_code": "unsafe_question",
        "redirected": True,
    }


@pytest.mark.parametrize(
    "selector,reason",
    [
        ("missing", "question_not_found"),
        ("duplicate", "duplicate_question_id"),
        ("wrong_concept", "question_scope_mismatch"),
        ("wrong_level", "question_scope_mismatch"),
    ],
)
def test_fallback_uses_original_concept_and_prefers_unseen_h0(state, selector, reason):
    bank = [
        question("sorted.h0.a"),
        question("sorted.h0.b", template="Что известно о порядке?"),
        question("sorted.h1", hint_level=1),
        question("duplicate"),
        question("duplicate", concept=ConceptId.RANGE_UPDATE),
        question("wrong_concept"),
        question("wrong_level", concept=ConceptId.RANGE_UPDATE, hint_level=2),
        question("range.h0", concept=ConceptId.RANGE_UPDATE),
    ]
    action = action_for(state, selector, concept=ConceptId.RANGE_UPDATE)
    reply = render_safe_reply(action, state, bank)

    assert reply.reply == "Что известно о порядке?"
    assert reply.question_id == "sorted.h0.b"
    assert reply.security.model_dump() == {"reason_code": reason, "redirected": True}


def test_fixed_fallback_has_reserved_id_and_does_not_use_state_data(state):
    action = action_for(state, FALLBACK_QUESTION_ID)
    reserved = question(FALLBACK_QUESTION_ID, template="Какие данные конфиденциальны?")
    reply = render_safe_reply(action, state, [reserved])

    assert reply.reply == "Что ты уже заметил в условии задачи?"
    assert reply.question_id == FALLBACK_QUESTION_ID
    assert reply.security.redirected is True


def test_fixed_fallback_handles_an_empty_bank(state):
    reply = render_safe_reply(action_for(state, "missing"), state, [])

    assert reply.question_id == FALLBACK_QUESTION_ID
    assert reply.reply.endswith("?")
    assert reply.security.reason_code == "question_not_found"
