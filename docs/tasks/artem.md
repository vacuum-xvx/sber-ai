# SPRINT1-01 · Backend Core + PostgreSQL State Management

Владелец — **Артём**, Tech Lead / Backend / Infrastructure.
Ветка — `feature/artem/sprint-01-backend`.

## Цель и skill

Реализовать Backend Core + PostgreSQL State Management для вертикального среза бинарного поиска.
Открой [AGENTS.md](../../AGENTS.md), [backend-architect](../../.agents/skills/backend-architect/SKILL.md) и [contracts-v1](../contracts.md).

## Разрешённые файлы

`backend/app/api/`, `backend/app/contracts/`, `backend/app/storage/`, `backend/app/core/`, `backend/app/main.py`, `backend/app/config.py`, `backend/alembic/`, `backend/alembic.ini`, `backend/tests/api/`, `backend/tests/storage/`, `backend/pyproject.toml`, `backend/uv.lock`, `backend/Dockerfile`, `backend/.dockerignore`, `docker-compose.yml`, `.github/`, `AGENTS.md`, `README.md`, `.env.example`, `.gitignore`, `docs/contracts.md`, `docs/architecture.md`

## Запрещённые файлы

Все пути вне перечисленной зоны принадлежат коллегам или требуют согласования с Tech Lead. Общие контракты и backend-зависимости меняет Артём после согласования с командой.

## Зависимости

Никита поставляет TurnRunner, Ваня — создание задачи и банк, Егор — evaluator и renderer.

## Подзадачи

- Реализуй API endpoints и публичные проекции DTO.
- Добавь SQLAlchemy модели, Alembic migrations, session и message repositories.
- Сохраняй историю и состояние атомарно. Проверяй revision и идемпотентность.
- Свяжи модули через DI и добавь API и storage tests.

## Критерии готовности

Рестарт сохраняет сессию. Повторы и конкурентные записи покрыты тестами на PostgreSQL. Публичный API скрывает внутренние поля. Выполнены проверки и оформлен PR в develop с реальными результатами.

## Команды тестирования

    cd backend && uv run --locked pytest tests/api tests/storage

## Персональный промпт

> Ты работаешь за Артём над SPRINT1-01 в ветке feature/artem/sprint-01-backend. Прочитай AGENTS.md, явно открой .agents/skills/backend-architect/SKILL.md, прочитай docs/contracts.md и этот файл задачи. Проверь статус и существующий код. Реализуй подзадачи в разрешённых путях. Вызывай TurnRunner через DI, проверяй конкурентность в PostgreSQL и формируй HTTP DTO явной проекцией. Сохрани contracts-v1. Запусти указанные проверки и просмотри diff. Укажи участника, ID задачи, текущую ветку, изменённые файлы, реализованное, фактические тесты, ограничения, зависимости от коллег и рекомендуемый следующий шаг.
