# contracts-v1

Канонический источник схем — [Pydantic-модели](../backend/app/contracts/). Публичные DTO собираются явной проекцией. Дополнительные поля DTO запрещены. Идентификаторы сессий, задач и сообщений — UUID. H0–H5 сериализуются числами 0–5.

| Модуль | Контракт |
| --- | --- |
| enums | ConceptId, ConceptStatus, SessionStatus, LearningPhase, EvaluationIntent, AnswerQuality, DomainVerdict. Все строковые значения зафиксированы [в коде](../backend/app/contracts/enums.py). |
| task | PublicTaskSpec содержит task_id, statement, array, target. TaskSpec содержит public, accepted_indices и hidden_cases. Индексы с нуля, пустой список означает отсутствие цели. HiddenCase содержит array, target и accepted_indices. |
| session | SessionState хранит task_id и снимок task, текущий навык, фазу, статус, H0–H5, счётчики попыток и отсутствия прогресса, concepts, misconceptions, question_history, assistance_ledger, recent_student_messages, completion_evidence и revision. |
| session | StudentMessage содержит session_id, серверный message_id, client_message_id и message. ConceptProgress содержит concept_id, status, evidence_ids. AssistanceEntry записывает показанный question_id, concept_id, hint_level и disclosure_tags. |
| evaluation | Evaluation содержит intent, answer_quality, misconception (код либо null), confidence (0–1). |
| evidence | DomainEvidence содержит concept_id, verdict, evidence_ids, reason_code. CompletionEvidence содержит solution_message_id, transfer_message_id, verified_concepts. |
| questions | QuestionSpec содержит id, concept_id, hint_level, question_type, template, disclosure_tags. ID стабилен и уникален в банке. |
| dialogue | TutorAction содержит question_id, current_concept, hint_level, next_state. TutorReply содержит проверенный reply, фактический question_id и опциональный SecurityEvent с reason_code и redirected. TurnResult содержит итоговый next_state и TutorReply. TutorMessage содержит message_id и reply. |
| api | HTTP DTO определены в [api.py](../backend/app/contracts/api.py). |

Evidence IDs ссылаются на серверные UUID сообщений ученика. Граф получает StudentMessage и добавляет его в recent_student_messages до вызова evaluator и валидатора. Последний элемент представляет текущий ход. Контекст передаётся в порядке добавления, до 20 последних сообщений. Полная история хранится отдельно. reason_code и misconception — короткие машинные идентификаторы, которые владельцы компонентов согласуют до интеграции.

## Интерфейсы модулей

Полные сигнатуры и типы заданы в [protocols.py](../backend/app/contracts/protocols.py).

- Егор реализует async evaluate_message(message, state) → Evaluation и render_safe_reply(action, state, question_bank) → TutorReply.
- Ваня реализует generate_task(seed=None) → TaskSpec, get_question_bank() → list[QuestionSpec] и validate_attempt(message, state, task) → DomainEvidence.
- Никита реализует advance(state, evaluation, evidence, question_bank) → TutorAction и async run_turn(message, state) → TurnResult в LangGraph. initialize_session(state) → TurnResult выбирает и проверяет первый вопрос, записывает помощь, оставляет revision=0. Вход — свежий SessionState с задачей, созданной Domain.
- Артём связывает реализации через DI. PostgreSQL хранит каноническую сессию. Граф работает с переданным снимком и возвращает итог хода. Независимое постоянное состояние графа запрещено.

Предметное свидетельство требуется для подтверждения прогресса. При отклонении перехода граф сохраняет исходный учебный прогресс и записывает фактически показанный fallback. Извлечение ответа оставляет уровень помощи и прогресс неизменными. Для завершения обязательны самостоятельное решение, проверка переноса и подтверждение семи навыков.

## HTTP API

| Метод и путь | Запрос | Ответ |
| --- | --- | --- |
| GET /api/health | — | 200 HealthResponse, liveness |
| GET /api/auth/{provider}/start | `sber` или `telegram` | 302 на страницу входа провайдера, cookie попытки |
| GET /api/auth/{provider}/callback | `state` и `code` от провайдера | 303 на `AUTH_SUCCESS_URL`, cookie сессии входа |
| GET /api/auth/me | Cookie сессии входа | 200 CurrentUserResponse с `user_id` (UUID) и `provider` |
| POST /api/auth/logout | Cookie сессии входа, разрешённый `Origin` | 204, отзыв сессии и удаление cookie |
| POST /api/sessions | CreateSessionRequest, тело можно опустить | 201 SessionResponse, публичная задача и первый безопасный вопрос |
| GET /api/sessions/{session_id} | UUID | 200 SessionResponse, публичный снимок |
| POST /api/sessions/{session_id}/messages | PostMessageRequest, необязательный If-Match | 200 MessageResponse |
| GET /api/sessions/{session_id}/progress | UUID | 200 ProgressResponse |
| GET /api/sessions/{session_id}/messages | UUID, необязательные cursor и limit (1–100, по умолчанию 50) | 200 HistoryResponse |

Sprint 0 обслуживает /api/health. Остальные маршруты добавляются в Sprint 1. FastAPI отдаёт 404 для отсутствующего маршрута. Команда npm run api:types из frontend генерирует TypeScript из /openapi.json работающего backend без LLM. Схема Sprint 0 содержит health, а покрытие расширяется при регистрации маршрутов.

Пример запроса

    {"message":"Я хочу получить готовый код","client_message_id":"80000000-0000-4000-8000-000000000001"}

Пример ответа

    {
      "session_id":"80000000-0000-4000-8000-000000000002",
      "message_id":"80000000-0000-4000-8000-000000000003",
      "reply":"Что ты уже заметил в условии задачи?",
      "current_concept":"sorted_array",
      "hint_level":0,
      "status":"active",
      "progress":{"completed":0,"total":7},
      "concepts":[],
      "security":{"redirected":true},
      "revision":1
    }

- MessageResponse.message_id идентифицирует новый ответ тьютора. UUID сообщения ученика доступен в истории. История возвращается по возрастанию порядка записи, cursor непрозрачен, next_cursor=null обозначает конец.
- Строка message обрезается по краям и должна содержать от 1 до 4000 символов. Пустые строки, неверный UUID и дополнительные поля дают 422.
- Начальная revision равна 0. Принятый ход увеличивает её на 1. Revision выставляет API при сохранении. Граф сохраняет входное значение. Снимок и результат записываются атомарно с проверкой ожидаемой revision. Клиент может передать сильный ETag вида "1" в If-Match. Ответы со снимком возвращают ETag в том же формате.
- Пара (session_id, client_message_id) уникальна. Повтор с тем же нормализованным текстом возвращает сохранённое тело и ETag. Проверка повтора предшествует проверкам If-Match и статуса. Тот же ключ с другим текстом даёт 409.
- Скрытый навык отображается стабильным slot, меткой «Навык N» и concept_id=null. Для скрытого текущего навыка current_concept=null. completed считает навыки со статусом verified.
- Публичные DTO исключают эталонное решение, ожидаемые шаги, скрытые тесты, банк вопросов, оценки, сырой вывод LLM, промпты, инструкции и ключи. Публичное поле security содержит только redirected.
- Начинай вход навигацией браузера на `/api/auth/{provider}/start`. Для `/me`, `/logout` и учебного API передавай `credentials: "include"` при запросах с другого origin того же сайта. Браузер отправит `Origin` автоматически. Для ручного запроса с cookie используй origin API или значение из `BACKEND_CORS_ORIGINS`.
- При `AUTH_REQUIRED=true` все учебные маршруты требуют вход. Чужая, неизвестная или старая сессия без владельца возвращает `404`. При `AUTH_REQUIRED=false` гостевые сессии доступны по UUID, а сессии с владельцем доступны только ему.

## Ошибки Sprint 1

    {"error":{"code":"revision_conflict","message":"Сессия обновилась","current_revision":2}}

current_revision допускает null и применяется к конфликтам ревизий. Диагностика ответа исключает вывод LLM, текст ученика, трассировки и секреты.

| HTTP | code | Условие |
| --- | --- | --- |
| 401 | authentication_required | Для запроса нужна действующая сессия входа |
| 401 | invalid_login | Ответ провайдера или попытка входа отклонены |
| 403 | origin_forbidden | Отсутствует разрешённый Origin у POST с авторизацией или logout |
| 404 | auth_provider_disabled | Провайдер входа не настроен |
| 404 | session_not_found | Сессия отсутствует или недоступна пользователю |
| 409 | idempotency_conflict | Повтор ключа с другим текстом |
| 409 | revision_conflict | Конкурентное изменение без If-Match |
| 409 | session_not_active | Новый ход в закрытой или приостановленной сессии |
| 412 | revision_conflict | Не выполнен If-Match |
| 422 | validation_error | Неверный UUID, JSON, входные поля, параметры или формат If-Match |
| 502 | auth_provider_unavailable | Провайдер входа временно недоступен |
| 503 | service_unavailable | Хранилище или обязательная зависимость недоступны |
| 500 | internal_error | Непредвиденная серверная ошибка |

## Личные курсы и разборы тем

Все маршруты требуют cookie входа. POST дополнительно проверяет `Origin`. Публичные схемы определены в `backend/app/contracts/personal_learning.py`. Значения предмета: `math`, `physics`, `cs`.

| Маршрут | Запрос | Ответ |
| --- | --- | --- |
| GET /api/courses | `subject` | Список курсов аккаунта по предмету |
| POST /api/courses | `subject`, `title` | 201, курс с пустым планом |
| POST /api/courses/{id}/plan | `topics`, `revision` | 200, сохранённый курс |
| POST /api/courses/plan-drafts | `subject`, `title`, необязательные `goal` и `material` | 200, черновик `topics` |
| GET /api/topic-dialogues | `subject` | Список разборов аккаунта по предмету |
| POST /api/topic-dialogues | `subject`, `client_request_id`, название и/или вложение либо `course_topic` | 201, диалог с первым вопросом |
| GET /api/topic-dialogues/{id} | — | 200, история диалога и ревизия |
| POST /api/topic-dialogues/{id}/messages | `text`, `revision`, `client_request_id` | 200, обновлённая история и ревизия |

Вложение `material` содержит MIME-тип `content_type` и стандартный Base64 в `data`. Принимается один файл размером до 10 МиБ в формате PDF, DOCX, TXT (UTF-8), JPEG или PNG. Ссылка `course_topic` содержит `course_id`, индекс темы с нуля и `revision` сохранённого плана. Диалог хранит название темы на момент создания и поддерживает до 100 ответов ученика.

Несовпадение ревизий возвращает `409 revision_conflict`. Повтор запроса создания диалога или отправки сообщения с прежним UUID и теми же данными возвращает текущий снимок. Повтор с другими данными возвращает `409 idempotency_conflict`. Чужой курс или диалог возвращает `404 learning_not_found`.


В API персональных тем список диалогов и отдельный диалог возвращают поле
`status` со значением `active` или `completed`. Старые записи считаются активными.
После независимого решения и отдельного применения к новому примеру диалог
переходит в режим чтения. Повтор последнего запроса с тем же
`client_request_id` возвращает сохранённое завершение.
