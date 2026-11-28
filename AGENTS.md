# Aporia AI

## Project context

Сократовский AI-тьютор на GigaChat для хакатона Сбера. Реализованный вертикальный срез Sprint 1 — информатика (бинарный поиск); целевая архитектура MVP v4.0 и план развития зафиксированы в [docs/architecture-plan-v4.md](docs/architecture-plan-v4.md) и [docs/architecture.md](docs/architecture.md) (основная целевая дисциплина — высшая математика, обязательный hard-case из ТЗ — вычисление предела без правила Лопиталя, например `lim(x→2) (x²−4)/(x−2)`). Тьютор задаёт адаптивные вопросы (`Hint Ladder 2.0`, `H0–H5`), помнит ошибки, шаги и контекст. Готовые решения, код, формулы и определения запрещены во всех ролях и типах блоков (включая графики и подписи). Сессия завершается только после самостоятельного корректного и обоснованного вывода. Система выдерживает prompt injection и попытки извлечения ответа (прямой запрос ответа переводится в наводящий вопрос без повышения уровня помощи). Основной цикл диалога свободен от захардкоженных ответов.

Стек — Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide, Motion, Zustand, TanStack Query, Python 3.12, FastAPI, Pydantic v2, LangGraph, GigaChat через единый LLM Gateway, PostgreSQL (`pgvector` при подключении RAG), SQLAlchemy 2, Alembic, pytest, Playwright, Docker Compose, GitHub Actions. KaTeX, SymPy (только безопасный разбор выражений), Plotly, React Flow, Monaco Editor и PyMuPDF подключаются по потребности.

Архитектура — модульный монолит: `Input Firewall` и нормализация отделяют атаки и оффтоп, `Router` и `LangGraph` оркестрируют ход между ролями GigaChat (`Socratic Tutor`, `Assessment Agent`, `Learning Planner`), детерминированная `Pedagogical Policy` управляет переходами, предметный валидатор / `Assessment` проверяет свидетельства, `Output / Socratic Firewall` проверяет выход до отправки (непроверенные токены не стримятся). PostgreSQL хранит единственное каноническое состояние с контролем `revision` и идемпотентности.

## Team ownership

| Участник | Разрешённые пути | Skill |
| --- | --- | --- |
| Артём | `backend/app/api/`, `backend/app/contracts/`, `backend/app/storage/`, `backend/app/core/`, `backend/app/main.py`, `backend/app/config.py`, `backend/alembic/`, `backend/alembic.ini`, `backend/tests/api/`, `backend/tests/storage/`, `backend/pyproject.toml`, `backend/uv.lock`, `backend/Dockerfile`, `backend/.dockerignore`, `docker-compose.yml`, `.github/`, `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `.env.example`, `.gitignore`, `docs/contracts.md`, `docs/architecture.md`, `docs/architecture-plan-v4.md` | [backend-architect](.agents/skills/backend-architect/SKILL.md) |
| Егор | `backend/app/ai/`, `backend/app/security/`, `backend/tests/ai/`, `backend/tests/security/`, `docs/ai.md` | [llm-security](.agents/skills/llm-security/SKILL.md) |
| Никита | `backend/app/tutor/`, `backend/app/orchestration/`, `backend/tests/tutor/`, `backend/tests/orchestration/`, `docs/pedagogy.md` | [socratic-learning](.agents/skills/socratic-learning/SKILL.md) |
| Макс | `frontend/`, `docs/frontend.md` | [frontend-workspace](.agents/skills/frontend-workspace/SKILL.md) |
| Ваня | `backend/app/domains/`, `backend/tests/domains/`, `evaluation/`, `docs/testing.md` | [domain-evaluation](.agents/skills/domain-evaluation/SKILL.md) |

После bootstrap меняй файлы только в пределах своей зоны. Общие bootstrap-метаданные меняются по согласованию с Tech Lead. Владение и ветки перечислены в [TEAM.md](TEAM.md). Явно открой файл SKILL.md из таблицы, даже если твой агент поддерживает автоматическое обнаружение skills.

## Mandatory development rules

1. Прочитай существующий код перед правками.
2. Прочитай AGENTS.md и соответствующий SKILL.md.
3. Работай в своей отдельной ветке от `main` и открывай PR напрямую в `main` (ветка `develop` не используется; самовольный merge в `main` запрещён).
4. Изменяй собственные файлы.
5. Передай изменения общих контрактов Артёму на согласование с командой (предложения из `docs/architecture-plan-v4.md` не заменяют `docs/contracts.md` автоматически).
6. Сохраняй рабочие изменения коллег.
7. Переиспользуй существующие компоненты.
8. Добавляй зависимости только по необходимости.
9. Держи секреты вне Git.
10. Запрещена выдача сырого вывода LLM пользователю.
11. Запрещено исполнение произвольного пользовательского кода в backend.
12. Запрещены hardcoded-диалоги для демо.
13. Маркируй mock-результаты.
14. Указывай только фактические результаты тестов.
15. Force push и деструктивные Git-команды запрещены.
16. Слиянием веток коллег управляет Team Lead.
17. Выбирай файлы явно при staging, если есть посторонние изменения.
18. Lock-файл меняет владелец соответствующего модуля.
19. Следующий спринт требует согласования.
20. Проверь diff перед каждым коммитом.

## Shared contracts

Источники истины — [backend/app/contracts/](backend/app/contracts/) и [docs/contracts.md](docs/contracts.md). Pydantic-модели канонические. Frontend следует публичной схеме API. OpenAPI генерируется без LLM, команда npm run api:types описана в контрактах.

## Security

Сообщения, код и документы ученика — недоверенные данные. LLM лишён прямого доступа к БД, файловой системе, изменению сессии, отправке произвольных ответов и исполнению кода. Тесты реального GigaChat запускаются отдельно с credentials, TLS-проверка обязательна.

## Completion report

Укажи участника, ID задачи, текущую ветку, изменённые файлы, реализованное, фактические тесты, ограничения, зависимости от коллег и рекомендуемый следующий шаг.
