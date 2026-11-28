from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any
from uuid import uuid4

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.dependencies import get_domain, get_turn_runner
from app.config import Settings
from app.contracts.api import (
    ErrorResponse,
    HistoryResponse,
    MessageResponse,
    ProgressResponse,
    SessionResponse,
)
from app.contracts.dialogue import SecurityEvent
from app.contracts.enums import ConceptId, ConceptStatus, SessionStatus
from app.contracts.evidence import CompletionEvidence
from app.contracts.session import ConceptProgress, SessionState, StudentMessage
from app.main import create_app
from tests.api.conftest import (
    MockTestDomain,
    MockTestTurnRunner,
    set_session_status_mutator,
)

FORBIDDEN_INTERNAL_KEYS = {
    "accepted_indices",
    "hidden_cases",
    "assistance_ledger",
    "question_history",
    "misconceptions",
    "recent_student_messages",
    "completion_evidence",
    "reason_code",
}


def _collect_json_keys(value: Any) -> set[str]:
    keys: set[str] = set()
    if isinstance(value, dict):
        for k, v in value.items():
            keys.add(str(k))
            keys.update(_collect_json_keys(v))
    elif isinstance(value, list):
        for item in value:
            keys.update(_collect_json_keys(item))
    return keys


@asynccontextmanager
async def _open_client(
    app: FastAPI, *, raise_app_exceptions: bool = True
) -> AsyncIterator[AsyncClient]:
    async with app.router.lifespan_context(app):
        transport = ASGITransport(
            app=app, raise_app_exceptions=raise_app_exceptions
        )
        async with AsyncClient(
            transport=transport, base_url="http://testserver"
        ) as client:
            yield client


@pytest.mark.anyio
async def test_create_session_without_body_and_with_seed(
    test_settings: Settings,
) -> None:
    domain = MockTestDomain()
    turn_runner = MockTestTurnRunner()
    app = create_app(
        settings=test_settings, domain=domain, turn_runner=turn_runner
    )

    async with _open_client(app) as client:
        resp_no_body = await client.post("/api/sessions")
        assert resp_no_body.status_code == 201
        assert resp_no_body.headers.get("etag") == '"0"'
        created_default = SessionResponse.model_validate(resp_no_body.json())
        assert created_default.revision == 0
        assert created_default.status == SessionStatus.ACTIVE
        assert created_default.first_message.reply.startswith(
            "[MOCK TEST DOUBLE]"
        )

        resp_seeded = await client.post("/api/sessions", json={"seed": 42})
        assert resp_seeded.status_code == 201
        assert resp_seeded.headers.get("etag") == '"0"'
        created_seeded = SessionResponse.model_validate(resp_seeded.json())
        expected_public_task = domain.generate_task(seed=42).public
        assert created_seeded.task == expected_public_task
        assert created_seeded.revision == 0

    assert domain.seed_calls[:2] == [None, 42]
    assert len(turn_runner.initialize_calls) == 2


@pytest.mark.anyio
async def test_session_persists_across_app_restart(
    test_settings: Settings,
) -> None:
    def _reveal_first_concept(
        message: StudentMessage, state: SessionState
    ) -> SessionState:
        updated_concepts = [
            ConceptProgress(
                concept_id=c.concept_id,
                status=(
                    ConceptStatus.VERIFIED
                    if c.concept_id == ConceptId.SORTED_ARRAY
                    else c.status
                ),
                evidence_ids=(
                    [message.message_id]
                    if c.concept_id == ConceptId.SORTED_ARRAY
                    else c.evidence_ids
                ),
            )
            for c in state.concepts
        ]
        return state.model_copy(
            update={
                "current_concept": ConceptId.SORTED_ARRAY,
                "hint_level": 1,
                "concepts": updated_concepts,
            }
        )

    app1 = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=MockTestTurnRunner(state_mutator=_reveal_first_concept),
    )

    async with _open_client(app1) as client1:
        create_resp = await client1.post("/api/sessions", json={"seed": 42})
        assert create_resp.status_code == 201
        session_data = SessionResponse.model_validate(create_resp.json())
        session_id = session_data.session_id

        turn_resp = await client1.post(
            f"/api/sessions/{session_id}/messages",
            json={
                "message": "Элементы массива отсортированы по возрастанию",
                "client_message_id": str(uuid4()),
            },
            headers={"If-Match": '"0"'},
        )
        assert turn_resp.status_code == 200
        assert turn_resp.headers.get("etag") == '"1"'
        msg_data = MessageResponse.model_validate(turn_resp.json())
        assert msg_data.revision == 1

    app2 = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=MockTestTurnRunner(),
    )

    async with _open_client(app2) as client2:
        get_session_resp = await client2.get(f"/api/sessions/{session_id}")
        assert get_session_resp.status_code == 200
        assert get_session_resp.headers.get("etag") == '"1"'
        restored_session = SessionResponse.model_validate(
            get_session_resp.json()
        )
        assert restored_session.session_id == session_id
        assert restored_session.revision == 1
        assert restored_session.task == session_data.task
        assert restored_session.first_message == session_data.first_message
        assert restored_session.current_concept == ConceptId.SORTED_ARRAY
        assert restored_session.hint_level == 1
        assert restored_session.progress.completed == 1

        progress_resp = await client2.get(
            f"/api/sessions/{session_id}/progress"
        )
        assert progress_resp.status_code == 200
        if "etag" in progress_resp.headers:
            assert progress_resp.headers["etag"] == '"1"'
        restored_progress = ProgressResponse.model_validate(
            progress_resp.json()
        )
        assert restored_progress.revision == 1
        assert restored_progress.progress.completed == 1
        assert restored_progress.current_concept == ConceptId.SORTED_ARRAY

        history_resp = await client2.get(
            f"/api/sessions/{session_id}/messages"
        )
        assert history_resp.status_code == 200
        restored_history = HistoryResponse.model_validate(history_resp.json())
        assert len(restored_history.messages) == 3
        assert [m.role for m in restored_history.messages] == [
            "tutor",
            "student",
            "tutor",
        ]
        assert (
            restored_history.messages[0].message_id
            == session_data.first_message.message_id
        )
        assert (
            restored_history.messages[1].text
            == "Элементы массива отсортированы по возрастанию"
        )
        assert restored_history.messages[2].message_id == msg_data.message_id
        assert restored_history.messages[2].text == msg_data.reply


@pytest.mark.anyio
async def test_public_projection_hides_internal_fields_and_reveals_concepts(
    test_settings: Settings,
) -> None:
    def _advance_concepts(
        message: StudentMessage, state: SessionState
    ) -> SessionState:
        status_map = {
            ConceptId.SORTED_ARRAY: ConceptStatus.VERIFIED,
            ConceptId.SEARCH_BOUNDARIES: ConceptStatus.DEVELOPING,
            ConceptId.PIVOT_SELECTION: ConceptStatus.DEMONSTRATED,
            ConceptId.COMPARISON_LOGIC: ConceptStatus.GAP_DETECTED,
        }
        updated_concepts = [
            ConceptProgress(
                concept_id=c.concept_id,
                status=status_map.get(c.concept_id, ConceptStatus.UNKNOWN),
                evidence_ids=[message.message_id]
                if c.concept_id in status_map
                else [],
            )
            for c in state.concepts
        ]
        return state.model_copy(
            update={
                "current_concept": ConceptId.SEARCH_BOUNDARIES,
                "hint_level": 2,
                "concepts": updated_concepts,
                "completion_evidence": CompletionEvidence(
                    solution_message_id=message.message_id,
                    transfer_message_id=uuid4(),
                    verified_concepts=[ConceptId.SORTED_ARRAY],
                ),
            }
        )

    turn_runner = MockTestTurnRunner(
        security_event=SecurityEvent(
            reason_code="prompt_injection_blocked", redirected=True
        ),
        state_mutator=_advance_concepts,
    )
    app = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=turn_runner,
    )

    async with _open_client(app) as client:
        create_resp = await client.post("/api/sessions", json={"seed": 10})
        assert create_resp.status_code == 201
        initial_json = create_resp.json()
        assert FORBIDDEN_INTERNAL_KEYS.isdisjoint(
            _collect_json_keys(initial_json)
        )

        initial_dto = SessionResponse.model_validate(initial_json)
        assert initial_dto.current_concept is None
        assert initial_dto.progress.completed == 0
        assert initial_dto.progress.total == 7
        assert len(initial_dto.concepts) == 7
        for expected_slot, public_concept in enumerate(
            initial_dto.concepts, start=1
        ):
            assert public_concept.slot == expected_slot
            assert public_concept.concept_id is None
            assert public_concept.label == f"Навык {expected_slot}"
            assert public_concept.status == ConceptStatus.UNKNOWN

        msg_resp = await client.post(
            f"/api/sessions/{initial_dto.session_id}/messages",
            json={
                "message": "Левая граница 0, правая n - 1",
                "client_message_id": str(uuid4()),
            },
        )
        assert msg_resp.status_code == 200
        msg_json = msg_resp.json()
        assert FORBIDDEN_INTERNAL_KEYS.isdisjoint(_collect_json_keys(msg_json))
        assert "prompt_injection_blocked" not in msg_resp.text
        assert msg_json["security"] == {"redirected": True}

        msg_dto = MessageResponse.model_validate(msg_json)
        assert msg_dto.current_concept == ConceptId.SEARCH_BOUNDARIES
        assert msg_dto.progress.completed == 1
        assert msg_dto.progress.total == 7

        slot_1 = msg_dto.concepts[0]
        assert slot_1.slot == 1
        assert slot_1.concept_id == ConceptId.SORTED_ARRAY
        assert slot_1.status == ConceptStatus.VERIFIED
        assert slot_1.label != "Навык 1" and bool(slot_1.label.strip())

        slot_2 = msg_dto.concepts[1]
        assert slot_2.slot == 2
        assert slot_2.concept_id == ConceptId.SEARCH_BOUNDARIES
        assert slot_2.status == ConceptStatus.DEVELOPING
        assert slot_2.label != "Навык 2" and bool(slot_2.label.strip())

        for hidden_slot in msg_dto.concepts[4:]:
            assert hidden_slot.concept_id is None
            assert hidden_slot.label == f"Навык {hidden_slot.slot}"
            assert hidden_slot.status == ConceptStatus.UNKNOWN

        get_sess_json = (
            await client.get(f"/api/sessions/{initial_dto.session_id}")
        ).json()
        get_prog_json = (
            await client.get(f"/api/sessions/{initial_dto.session_id}/progress")
        ).json()
        get_hist_json = (
            await client.get(f"/api/sessions/{initial_dto.session_id}/messages")
        ).json()

        for payload in (get_sess_json, get_prog_json, get_hist_json):
            assert FORBIDDEN_INTERNAL_KEYS.isdisjoint(
                _collect_json_keys(payload)
            )

        turn_runner.security_event = None
        msg_resp_2 = await client.post(
            f"/api/sessions/{initial_dto.session_id}/messages",
            json={
                "message": "Следующий шаг рассуждения",
                "client_message_id": str(uuid4()),
            },
        )
        assert msg_resp_2.status_code == 200
        assert msg_resp_2.json()["security"] == {"redirected": False}


@pytest.mark.anyio
async def test_idempotency_replay_precedence_and_conflict(
    test_settings: Settings,
) -> None:
    turn_runner = MockTestTurnRunner()
    app = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=turn_runner,
    )

    async with _open_client(app) as client:
        create_resp = await client.post("/api/sessions")
        session_id = create_resp.json()["session_id"]

        cid_1 = str(uuid4())
        first_post = await client.post(
            f"/api/sessions/{session_id}/messages",
            json={
                "message": "  ответ с пробелами по краям  ",
                "client_message_id": cid_1,
            },
            headers={"If-Match": '"0"'},
        )
        assert first_post.status_code == 200
        assert first_post.headers.get("etag") == '"1"'
        first_body = first_post.json()
        assert len(turn_runner.run_turn_calls) == 1
        assert (
            turn_runner.run_turn_calls[0][0].message
            == "ответ с пробелами по краям"
        )

        replay_trimmed = await client.post(
            f"/api/sessions/{session_id}/messages",
            json={
                "message": "ответ с пробелами по краям",
                "client_message_id": cid_1,
            },
            headers={"If-Match": '"0"'},
        )
        assert replay_trimmed.status_code == 200
        assert replay_trimmed.headers.get("etag") == '"1"'
        assert replay_trimmed.json() == first_body
        assert len(turn_runner.run_turn_calls) == 1

        turn_runner.state_mutator = set_session_status_mutator(
            SessionStatus.COMPLETED
        )
        cid_2 = str(uuid4())
        complete_post = await client.post(
            f"/api/sessions/{session_id}/messages",
            json={
                "message": "Финальное самостоятельное решение",
                "client_message_id": cid_2,
            },
            headers={"If-Match": '"1"'},
        )
        assert complete_post.status_code == 200
        assert complete_post.headers.get("etag") == '"2"'
        complete_body = complete_post.json()
        assert complete_body["status"] == "completed"
        assert len(turn_runner.run_turn_calls) == 2

        replay_after_completed = await client.post(
            f"/api/sessions/{session_id}/messages",
            json={
                "message": "\n  ответ с пробелами по краям \t",
                "client_message_id": cid_1,
            },
            headers={"If-Match": '"0"'},
        )
        assert replay_after_completed.status_code == 200
        assert replay_after_completed.headers.get("etag") == '"1"'
        assert replay_after_completed.json() == first_body
        assert len(turn_runner.run_turn_calls) == 2

        replay_cid_2 = await client.post(
            f"/api/sessions/{session_id}/messages",
            json={
                "message": "Финальное самостоятельное решение",
                "client_message_id": cid_2,
            },
            headers={"If-Match": '"0"'},
        )
        assert replay_cid_2.status_code == 200
        assert replay_cid_2.headers.get("etag") == '"2"'
        assert replay_cid_2.json() == complete_body
        assert len(turn_runner.run_turn_calls) == 2

        conflict_resp = await client.post(
            f"/api/sessions/{session_id}/messages",
            json={
                "message": "Подменённый текст с тем же ключом",
                "client_message_id": cid_1,
            },
        )
        assert conflict_resp.status_code == 409
        conflict_err = ErrorResponse.model_validate(conflict_resp.json())
        assert conflict_err.error.code == "idempotency_conflict"
        assert len(turn_runner.run_turn_calls) == 2


@pytest.mark.anyio
async def test_etag_stale_if_match_and_concurrent_post_messages(
    test_settings: Settings,
) -> None:
    slow_runner = MockTestTurnRunner(delay_seconds=0.08)
    app = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=slow_runner,
    )

    async with _open_client(app) as client:
        session_a = (await client.post("/api/sessions")).json()["session_id"]

        resp_1, resp_2 = await asyncio.gather(
            client.post(
                f"/api/sessions/{session_a}/messages",
                json={
                    "message": "Параллельный ход 1 без If-Match",
                    "client_message_id": str(uuid4()),
                },
            ),
            client.post(
                f"/api/sessions/{session_a}/messages",
                json={
                    "message": "Параллельный ход 2 без If-Match",
                    "client_message_id": str(uuid4()),
                },
            ),
        )
        statuses_no_if_match = sorted([resp_1.status_code, resp_2.status_code])
        assert statuses_no_if_match == [200, 409]

        winner_a = resp_1 if resp_1.status_code == 200 else resp_2
        loser_a = resp_2 if resp_1.status_code == 200 else resp_1
        assert winner_a.headers.get("etag") == '"1"'
        assert winner_a.json()["revision"] == 1

        conflict_a = ErrorResponse.model_validate(loser_a.json())
        assert conflict_a.error.code == "revision_conflict"
        assert conflict_a.error.current_revision == 1

        stale_resp = await client.post(
            f"/api/sessions/{session_a}/messages",
            json={
                "message": "Ход с устаревшим If-Match",
                "client_message_id": str(uuid4()),
            },
            headers={"If-Match": '"0"'},
        )
        assert stale_resp.status_code == 412
        stale_err = ErrorResponse.model_validate(stale_resp.json())
        assert stale_err.error.code == "revision_conflict"
        assert stale_err.error.current_revision == 1

        history_a = HistoryResponse.model_validate(
            (await client.get(f"/api/sessions/{session_a}/messages")).json()
        )
        assert len(history_a.messages) == 3

        session_b = (await client.post("/api/sessions")).json()["session_id"]
        resp_b1, resp_b2 = await asyncio.gather(
            client.post(
                f"/api/sessions/{session_b}/messages",
                json={
                    "message": "Параллельный ход 1 с If-Match",
                    "client_message_id": str(uuid4()),
                },
                headers={"If-Match": '"0"'},
            ),
            client.post(
                f"/api/sessions/{session_b}/messages",
                json={
                    "message": "Параллельный ход 2 с If-Match",
                    "client_message_id": str(uuid4()),
                },
                headers={"If-Match": '"0"'},
            ),
        )
        statuses_with_if_match = sorted(
            [resp_b1.status_code, resp_b2.status_code]
        )
        assert statuses_with_if_match == [200, 412]

        winner_b = resp_b1 if resp_b1.status_code == 200 else resp_b2
        loser_b = resp_b2 if resp_b1.status_code == 200 else resp_b1
        assert winner_b.headers.get("etag") == '"1"'
        assert winner_b.json()["revision"] == 1

        conflict_b = ErrorResponse.model_validate(loser_b.json())
        assert conflict_b.error.code == "revision_conflict"
        assert conflict_b.error.current_revision == 1


@pytest.mark.anyio
async def test_not_found_and_session_not_active_errors(
    test_settings: Settings,
) -> None:
    turn_runner = MockTestTurnRunner()
    app = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=turn_runner,
    )

    async with _open_client(app) as client:
        unknown_id = uuid4()
        not_found_responses = [
            await client.get(f"/api/sessions/{unknown_id}"),
            await client.post(
                f"/api/sessions/{unknown_id}/messages",
                json={
                    "message": "Привет",
                    "client_message_id": str(uuid4()),
                },
            ),
            await client.get(f"/api/sessions/{unknown_id}/progress"),
            await client.get(f"/api/sessions/{unknown_id}/messages"),
        ]
        for resp in not_found_responses:
            assert resp.status_code == 404
            parsed = ErrorResponse.model_validate(resp.json())
            assert parsed.error.code == "session_not_found"

        for terminal_status in (SessionStatus.COMPLETED, SessionStatus.PAUSED):
            session_id = (await client.post("/api/sessions")).json()[
                "session_id"
            ]
            turn_runner.state_mutator = set_session_status_mutator(
                terminal_status
            )
            transition_resp = await client.post(
                f"/api/sessions/{session_id}/messages",
                json={
                    "message": "Переход статуса",
                    "client_message_id": str(uuid4()),
                },
            )
            assert transition_resp.status_code == 200
            assert transition_resp.json()["status"] == terminal_status.value

            inactive_resp = await client.post(
                f"/api/sessions/{session_id}/messages",
                json={
                    "message": "Новый ход после закрытия или паузы",
                    "client_message_id": str(uuid4()),
                },
            )
            assert inactive_resp.status_code == 409
            inactive_err = ErrorResponse.model_validate(inactive_resp.json())
            assert inactive_err.error.code == "session_not_active"


@pytest.mark.anyio
async def test_validation_errors_422_and_student_text_never_leaks(
    test_settings: Settings,
) -> None:
    app = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=MockTestTurnRunner(),
    )

    async with _open_client(app) as client:
        session_id = (await client.post("/api/sessions")).json()["session_id"]
        other_session_id = (await client.post("/api/sessions")).json()[
            "session_id"
        ]

        for step in range(2):
            await client.post(
                f"/api/sessions/{other_session_id}/messages",
                json={
                    "message": f"Ход {step}",
                    "client_message_id": str(uuid4()),
                },
            )
        foreign_cursor = (
            await client.get(
                f"/api/sessions/{other_session_id}/messages",
                params={"limit": 1},
            )
        ).json()["next_cursor"]
        assert foreign_cursor is not None

        secret_student_marker = "SECRET_STUDENT_MESSAGE_DO_NOT_ECHO_98765"
        long_secret_message = secret_student_marker + ("ы" * 4001)

        invalid_calls = [
            await client.get("/api/sessions/not-a-uuid"),
            await client.get("/api/sessions/not-a-uuid/progress"),
            await client.get("/api/sessions/not-a-uuid/messages"),
            await client.post(
                "/api/sessions/not-a-uuid/messages",
                json={
                    "message": secret_student_marker,
                    "client_message_id": str(uuid4()),
                },
            ),
            await client.post(
                "/api/sessions",
                json={"seed": 1, "unexpected_field": True},
            ),
            await client.post(
                f"/api/sessions/{session_id}/messages",
                json={"message": "   ", "client_message_id": str(uuid4())},
            ),
            await client.post(
                f"/api/sessions/{session_id}/messages",
                json={
                    "message": long_secret_message,
                    "client_message_id": str(uuid4()),
                },
            ),
            await client.post(
                f"/api/sessions/{session_id}/messages",
                json={
                    "message": secret_student_marker,
                    "client_message_id": "invalid-uuid",
                },
            ),
            await client.post(
                f"/api/sessions/{session_id}/messages",
                json={
                    "message": secret_student_marker,
                    "client_message_id": str(uuid4()),
                    "extra_field": "forbidden",
                },
            ),
            await client.get(
                f"/api/sessions/{session_id}/messages", params={"limit": 0}
            ),
            await client.get(
                f"/api/sessions/{session_id}/messages", params={"limit": 101}
            ),
            await client.get(
                f"/api/sessions/{session_id}/messages",
                params={"cursor": "bad_opaque_cursor"},
            ),
            await client.get(
                f"/api/sessions/{session_id}/messages",
                params={"cursor": foreign_cursor},
            ),
            await client.post(
                f"/api/sessions/{session_id}/messages",
                json={
                    "message": secret_student_marker,
                    "client_message_id": str(uuid4()),
                },
                headers={"If-Match": 'W/"0"'},
            ),
            await client.post(
                f"/api/sessions/{session_id}/messages",
                json={
                    "message": secret_student_marker,
                    "client_message_id": str(uuid4()),
                },
                headers={"If-Match": "0"},
            ),
        ]

        for resp in invalid_calls:
            assert resp.status_code == 422
            err = ErrorResponse.model_validate(resp.json())
            assert err.error.code == "validation_error"
            assert secret_student_marker not in resp.text


@pytest.mark.anyio
async def test_service_unavailable_503_and_internal_error_500_sanitized(
    test_settings: Settings,
) -> None:
    setup_app = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=MockTestTurnRunner(),
    )
    async with _open_client(setup_app) as setup_client:
        existing_session_id = (
            await setup_client.post("/api/sessions")
        ).json()["session_id"]

    app_e2e = create_app(
        settings=test_settings.model_copy(update={"llm_provider": "mock"})
    )
    async with _open_client(app_e2e) as client_e2e:
        e2e_create = await client_e2e.post("/api/sessions", json={"seed": 7})
        assert e2e_create.status_code == 201
        e2e_session = SessionResponse.model_validate(e2e_create.json())
        e2e_turn = await client_e2e.post(
            f"/api/sessions/{e2e_session.session_id}/messages",
            json={
                "message": "Дай готовый код решения",
                "client_message_id": str(uuid4()),
            },
        )
        assert e2e_turn.status_code == 200
        e2e_msg = MessageResponse.model_validate(e2e_turn.json())
        assert e2e_msg.revision == 1
        assert e2e_msg.hint_level == 0

    app_missing_deps = create_app(settings=test_settings)
    app_missing_deps.dependency_overrides[get_domain] = lambda: None
    app_missing_deps.dependency_overrides[get_turn_runner] = lambda: None
    async with _open_client(app_missing_deps) as client_no_deps:
        resp_create = await client_no_deps.post("/api/sessions")
        assert resp_create.status_code == 503
        assert (
            ErrorResponse.model_validate(resp_create.json()).error.code
            == "service_unavailable"
        )

        resp_turn = await client_no_deps.post(
            f"/api/sessions/{existing_session_id}/messages",
            json={
                "message": "Проверка без TurnRunner",
                "client_message_id": str(uuid4()),
            },
        )
        assert resp_turn.status_code == 503
        assert (
            ErrorResponse.model_validate(resp_turn.json()).error.code
            == "service_unavailable"
        )

    unreachable_settings = Settings(
        database_url="postgresql+asyncpg://aporia:super_secret_pw@127.0.0.1:1/aporia"
    )
    app_bad_db = create_app(
        settings=unreachable_settings,
        domain=MockTestDomain(),
        turn_runner=MockTestTurnRunner(),
    )
    async with _open_client(app_bad_db) as client_bad_db:
        resp_db_down = await client_bad_db.get(
            f"/api/sessions/{existing_session_id}"
        )
        assert resp_db_down.status_code == 503
        assert (
            ErrorResponse.model_validate(resp_db_down.json()).error.code
            == "service_unavailable"
        )
        assert "super_secret_pw" not in resp_db_down.text

    crashing_runner = MockTestTurnRunner(
        raise_error=RuntimeError("INTERNAL_STACK_SECRET_TOKEN_555")
    )
    app_crashing = create_app(
        settings=test_settings,
        domain=MockTestDomain(),
        turn_runner=crashing_runner,
    )
    async with _open_client(
        app_crashing, raise_app_exceptions=False
    ) as client_crash:
        resp_500 = await client_crash.post(
            f"/api/sessions/{existing_session_id}/messages",
            json={
                "message": "Вызов аварийного сбоя TurnRunner",
                "client_message_id": str(uuid4()),
            },
        )
        assert resp_500.status_code == 500
        err_500 = ErrorResponse.model_validate(resp_500.json())
        assert err_500.error.code == "internal_error"
        assert "INTERNAL_STACK_SECRET_TOKEN_555" not in resp_500.text
        assert "Traceback" not in resp_500.text


@pytest.mark.anyio
async def test_openapi_schema_generated_without_db_or_llm() -> None:
    offline_settings = Settings(
        database_url="postgresql+asyncpg://aporia:offline@127.0.0.1:1/aporia",
        llm_provider="mock",
        gigachat_credentials=None,
    )
    app = create_app(settings=offline_settings)

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        resp = await client.get("/openapi.json")

    assert resp.status_code == 200
    schema = resp.json()
    paths = schema.get("paths", {})

    expected_operations = {
        ("/api/health", "get"),
        ("/api/sessions", "post"),
        ("/api/sessions/{session_id}", "get"),
        ("/api/sessions/{session_id}/messages", "post"),
        ("/api/sessions/{session_id}/progress", "get"),
        ("/api/sessions/{session_id}/messages", "get"),
    }
    actual_operations = {
        (path, method.lower())
        for path, methods in paths.items()
        for method in methods
        if method.lower() in {"get", "post", "put", "patch", "delete"}
    }
    assert expected_operations.issubset(actual_operations)

    component_schemas = set(schema.get("components", {}).get("schemas", {}))
    assert "TaskSpec" not in component_schemas
    assert "HiddenCase" not in component_schemas
    assert "SessionState" not in component_schemas


@pytest.mark.anyio
async def test_catalog_topics_keep_separate_sessions(test_settings: Settings) -> None:
    app = create_app(settings=test_settings, domain=MockTestDomain(), turn_runner=MockTestTurnRunner())
    async with _open_client(app) as client:
        async def create(topic_id):
            response = await client.post("/api/sessions", json={"topic_id": topic_id})
            assert response.status_code == 201
            return response.json()

        limits = await create("task-limit")
        physics = await create("task-newton-incline")
        quicksort = await create("task-quicksort")
        assert limits["task"]["topic_id"] == "task-limit"
        assert physics["task"]["topic_id"] == "task-newton-incline"
        assert quicksort["task"]["topic_id"] == "task-quicksort"
        assert "наклонной плоскости" in physics["task"]["statement"]
        assert physics["task"]["statement"] != limits["task"]["statement"]
        assert physics["session_id"] != limits["session_id"]

        session_url = f"/api/sessions/{limits['session_id']}"
        bare_attempt = await client.post(
            f"{session_url}/messages",
            json={"message": "6", "client_message_id": str(uuid4())},
        )
        assert bare_attempt.status_code == 200
        assert bare_attempt.json()["progress"] == {"completed": 0, "total": 2}

        for answer, expected in (
            ("x²−9=(x−3)(x+3). При x≠3 сокращаю общий множитель, предел равен 6.", 1),
            ("x²−16=(x−4)(x+4). При x≠4 сокращаю общий множитель, предел равен 8.", 2),
        ):
            response = await client.post(
                f"{session_url}/messages",
                json={"message": answer, "client_message_id": str(uuid4())},
            )
            assert response.status_code == 200
            assert response.json()["progress"] == {"completed": expected, "total": 2}

        restored = await client.get(session_url)
        assert restored.json()["status"] == "completed"
        unchanged = await client.get(f"/api/sessions/{physics['session_id']}")
        assert unchanged.json()["revision"] == 0
        invalid = await client.post("/api/sessions", json={"topic_id": "unknown"})
        assert invalid.status_code == 422
