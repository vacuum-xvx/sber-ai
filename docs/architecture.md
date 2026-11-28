# Архитектура Aporia AI

Полная целевая спецификация архитектуры и плана реализации зафиксирована в [architecture-plan-v4.md](architecture-plan-v4.md) (версия 4.0). Действующие схемы API и протоколы модулей зафиксированы в [contracts-v1](contracts.md) и меняются только по согласованию с Tech Lead и командой.

## 1. Концепция и дисциплины

Aporia AI — модульный монолит сократовского AI-тьютора на базе GigaChat, который ведёт студента к самостоятельному пониманию через адаптивные вопросы (`Hint Ladder 2.0`, уровни `H0–H5`) без выдачи готовых решений, формул, кода и определений.

- **Реализованный вертикальный срез (Sprint 1 в `main`):** информатика — модуль бинарного поиска (`BinarySearchDomain`, 7 навыков, предметный валидатор, LangGraph `TurnRunner`, детерминированная педагогическая политика `H0–H5`, атомарное хранилище сессий и истории в PostgreSQL с проверкой `revision`, `ETag`/`If-Match` и идемпотентностью).
- **Целевая основная дисциплина и hard-case MVP (v4.0):** высшая математика с обязательным сценарием из ТЗ — **вычисление предела без правила Лопиталя** (например, `lim(x→2) (x²−4)/(x−2)`), с дальнейшим расширением каталога по математике, информатике и общей физике.

## 2. Целевой Response Pipeline (v4.0)

    Запрос ученика → API / Session Manager → Input Normalizer → Input Firewall
                                                                     ├─ Оффтоп / атака → Безопасный ответ
                                                                     └─ Учебный запрос → Intent Router → Context Builder
                                                                             (Memory + Student Model + RAG + Strict Policy)
                                                                                                ↓
                                                                   Выбор одной роли: Socratic Tutor | Assessment Agent | Learning Planner
                                                                                                ↓
                                                                     GigaChat Gateway ⇄ Tool Executor (белый список, SymPy, графики)
                                                                                                ↓
                                                                  Schema Validator → Output Firewall (≤ 1 retry, иначе безопасный fallback)
                                                                                                ↓
                                                                   State Manager (PostgreSQL / pgvector) → Response Composer → UI

- **Модульный монолит (KISS / YAGNI):** один backend (FastAPI), одна база данных PostgreSQL (единственный источник истины без дублирующего checkpointer), один общий `GigaChat Gateway`.
- **Три специализированные роли одной LLM:**
  - `Socratic Tutor` — ведёт учебный диалог, диагностирует пробелы, декомпозирует шаг и перенаправляет запросы готового ответа в наводящий вопрос.
  - `Assessment Agent` — проверяет самостоятельно сформулированный вывод и метод решения (например, отсутствие правила Лопиталя по объяснению студента).
  - `Learning Planner` — формирует и обновляет образовательный маршрут на основе подтверждённых предметных свидетельств.
- **Двухконтурная защита:**
  - `Input Firewall` отделяет спам, оффтоп, jailbreak и подмену ролей; прямой запрос «дай ответ» не блокируется как атака, а маршрутизируется в `Tutor` с неизменной политикой.
  - `Output Firewall` проверяет текст, формулы, код, определения, подписи и параметры визуализаций до отправки пользователю. Непроверенные токены в чат не стримятся; при сбое или отклонении срабатывает не более одной попытки исправления либо проверенный безопасный fallback без повышения прогресса.
- **Инструменты и визуализация:** вызываются строго по белому списку роли с контролем параметров и тайм-аутов (`search_knowledge`, `verify_math` через безопасный разбор в SymPy, `get_exercise`, `get_prerequisites`, `get_student_profile`, `create_visualization_spec`). Клиент рендерит только декларативные спецификации (Plotly, React Flow, KaTeX) и никогда не исполняет сгенерированный код/HTML.

## 3. Среда исполнения и совместимость

В сети Docker Compose база данных доступна как `postgres:5432`, API как `backend:8000`, пользовательской точкой входа служит `http://localhost:3000`.

- Next.js 16 (Node.js 22, TypeScript 5.1+, отдельный ESLint CLI), React, Tailwind CSS, shadcn/ui, Zustand, TanStack Query.
- FastAPI + Pydantic v2 на Python 3.12 (`backend/uv.lock`), LangGraph 1.x для детерминированной оркестрации хода.
- PostgreSQL 17 + SQLAlchemy 2.0 (`create_async_engine`, `asyncpg`) + Alembic (`run_sync`), при подключении RAG — `pgvector`.

Ссылки на документацию стека:
- [Next.js Installation](https://nextjs.org/docs/app/getting-started/installation)
- [FastAPI Pydantic v2](https://fastapi.tiangolo.com/how-to/migrate-from-pydantic-v1-to-pydantic-v2/)
- [SQLAlchemy PostgreSQL](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html#asyncpg)
- [Alembic asyncio](https://alembic.sqlalchemy.org/en/latest/cookbook.html#using-asyncio-with-alembic)
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
