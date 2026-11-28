# Aporia AI

Адаптивный образовательный AI-тьютор на GigaChat в парадигме сократовского диалога. Реализованный вертикальный срез Sprint 1 — информатика (бинарный поиск); целевая архитектура MVP v4.0 охватывает высшую математику с обязательным hard-case вычисления предела без правила Лопиталя (`lim(x→2) (x²−4)/(x−2)`).

## Проблема

Готовый ответ помогает завершить упражнение, но скрывает пробелы в понимании. Aporia ведёт ученика вопросами и проверяет самостоятельное объяснение.

## Требования хакатона

Запрещены готовые решения, код, формулы и определения во всех ролях и визуализациях. Тьютор адаптирует вопросы (`Hint Ladder 2.0`, `H0–H5`) к пониманию, помнит ошибки и учебные шаги и завершает сессию только после самостоятельного корректного и обоснованного вывода. Запросы прямого ответа переводятся в наводящий вопрос, а prompt injection блокируется защитными контурами. В основном цикле готовые ответы отсутствуют.

## Архитектура

Модульный монолит: `Input Firewall` и нормализация проверяют вход, `Router` и `LangGraph` координируют специализированные роли GigaChat (`Socratic Tutor`, `Assessment Agent`, `Learning Planner`), детерминированная политика управляет переходами, предметный валидатор проверяет свидетельства, `Output / Socratic Firewall` контролирует реплику до отправки, а PostgreSQL хранит каноническое состояние. Действующие интерфейсы зафиксированы в [contracts-v1](docs/contracts.md), обзор — в [архитектуре](docs/architecture.md), полный целевой план v4.0 — в [architecture-plan-v4.md](docs/architecture-plan-v4.md).

## Technology Stack

- Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide, Motion, Zustand, TanStack Query.
- Python 3.12, FastAPI, Pydantic v2, LangGraph, GigaChat через LLM Provider, PostgreSQL, SQLAlchemy 2, Alembic.
- pytest, Playwright, Docker Compose, GitHub Actions.
- KaTeX, SymPy, Plotly, Monaco Editor, PyMuPDF входят в утверждённый стек и подключаются при появлении задач.

## Team

[Артём, Егор, Никита, Макс и Ваня](TEAM.md) отвечают за Backend/Infra, LLM/Firewall, LangGraph/педагогику, Frontend и предметный модуль/QA соответственно.

## Repository Structure

    backend/app/       API, contracts, storage и пакеты учебных компонентов
    backend/alembic/   конфигурация миграций PostgreSQL
    backend/tests/     тесты по зонам владения
    frontend/src/      Next.js App Router и каталоги будущих интерфейсов
    frontend/tests/    Playwright smoke
    evaluation/        datasets, scenarios, reports
    docs/              архитектура, contracts-v1, Sprint 1, личные задачи
    .agents/skills/    пять инструкций coding agents
    .github/           CI, шаблоны PR и задач

## Quick Start

    cp .env.example .env
    docker compose up --build

Frontend — http://localhost:3000. Backend — http://localhost:8000. Liveness — http://localhost:8000/api/health. PostgreSQL доступен внутри Compose на postgres:5432. Базовые образы — postgres:17.12-bookworm, python:3.12-slim-bookworm, node:22-bookworm-slim, uv:0.13.10.

## Environment Variables

| Группа | Переменные |
| --- | --- |
| Приложение | APP_ENV, BACKEND_CORS_ORIGINS (через запятую) |
| PostgreSQL | POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, DATABASE_URL |
| AI | LLM_PROVIDER, GIGACHAT_CREDENTIALS, GIGACHAT_SCOPE, GIGACHAT_MODEL, GIGACHAT_BASE_URL, GIGACHAT_CA_FILE, GIGACHAT_TIMEOUT_SECONDS |
| Frontend | NEXT_PUBLIC_API_URL — публичный URL backend, фиксируется при сборке frontend |

.env.example содержит локальные значения. При смене параметров PostgreSQL обнови DATABASE_URL. Для запуска backend на хосте используй хост и порт своей базы. Параметры GigaChat зарезервированы для Sprint 1, bootstrap запускается с пустыми credentials.

## Backend Development

    cd backend
    uv sync --locked --python 3.12
    uv run --locked uvicorn app.main:app --reload --port 8000

Точные версии — в backend/uv.lock. Для применения миграций внутри запущенного Compose используй make migrate. Ревизии прикладной схемы добавляются в Sprint 1.

### Вход через Сбер ID и Telegram

1. Укажи в `.env` публичный origin бэкенда в `AUTH_PUBLIC_URL`, адрес приложения после входа в `AUTH_SUCCESS_URL` и origin фронтенда в `BACKEND_CORS_ORIGINS`. Используй HTTPS и размещай API и фронтенд на одном сайте. Для локальной разработки доступен HTTP на loopback.
2. В BotFather открой настройки Login Widget бота, зарегистрируй callback `<AUTH_PUBLIC_URL>/api/auth/telegram/callback` и заполни `TELEGRAM_CLIENT_ID` и `TELEGRAM_CLIENT_SECRET`. Для этого клиента нужен алгоритм RS256. [Telegram Login](https://core.telegram.org/bots/telegram-login)
3. На портале Сбер ID зарегистрируй callback `<AUTH_PUBLIC_URL>/api/auth/sber/callback`. Заполни `SBER_ID_CLIENT_ID`, `SBER_ID_CLIENT_SECRET` и укажи контур `SBER_ID_ENVIRONMENT` (`sandbox` или `production`). Если контур возвращает другой `iss`, задай точное значение через `SBER_ID_ISSUER`. Укажи пути к PEM-файлам через `SBER_ID_CERT_FILE` и `SBER_ID_KEY_FILE`, при необходимости добавь CA через `SBER_ID_CA_FILE`. [Подключение Сбер ID](https://developers.sber.ru/docs/ru/sberid/service/overview)
4. Примени `make migrate` внутри запущенного Compose или `uv run --locked alembic upgrade head` из `backend` при запуске на хосте. Установи `AUTH_REQUIRED=true` и перезапусти бэкенд, когда вход настроен. По умолчанию режим гостевой. При включённой защите старые гостевые учебные сессии остаются в БД и недоступны через API.

Для Сбер ID в Docker задай пути внутри контейнера и подключи каталог с сертификатами в локальном Compose override. Пользователю контейнера `10001` нужен доступ на чтение ключа и сертификата.

```yaml
services:
  backend:
    volumes:
      - ./secrets/sber-id:/run/secrets/sber-id:ro
```

При настройке обратного прокси исключи query string callback-маршрутов из access log. Контракт входа и учебных маршрутов описан в [docs/contracts.md](docs/contracts.md).

### Свои курсы и разборы тем

Примени миграции и настрой хотя бы один провайдер входа. Если интерфейс проксирует `/api/`, используй его публичный origin в `AUTH_PUBLIC_URL`, чтобы cookie входа были доступны интерфейсу. Курсы и разборы требуют входа даже при открытом гостевом доступе к библиотеке задач.

Для генерации включи `LLM_PROVIDER=gigachat` и передай `GIGACHAT_CREDENTIALS`. По умолчанию GigaChat-2 обрабатывает текст и документы, а GigaChat-2-Max обрабатывает изображения. Если переопределяешь `GIGACHAT_MODEL`, выбери модель с поддержкой изображений. Укажи путь к доверенному PEM в `GIGACHAT_CA_FILE`, если сертификата нет в системном хранилище. В Compose подключи PEM в backend через том только для чтения и укажи путь внутри контейнера. [Сертификаты для GigaChat](https://developers.sber.ru/docs/ru/gigachat/certificates)

Для работы с интерфейсом предметов на хосте запусти `npm ci` и `npm run dev` из корня. Vite перенаправляет `/api/` на `BACKEND_URL` или `http://localhost:8000`.

## Frontend Development

    cd frontend
    npm install
    npm run dev

Используй Node.js 22 и npm 10 или новее. Для повторяемой установки предпочитай npm ci. В локальном режиме URL backend можно задать в frontend/.env.local. По умолчанию используется http://localhost:8000. npm run api:types использует OpenAPI работающего backend.

## Running Tests

    npm --prefix frontend ci
    cd frontend
    npx playwright install --only-shell chromium
    cd ..
    make test

make backend-test запускает Ruff и pytest. make frontend-check запускает lint, TypeScript, сборку и браузерный smoke. make up, down, logs, build и migrate работают с Docker Compose. Для Linux Playwright может потребовать системные зависимости, тогда используй npx playwright install --with-deps --only-shell chromium.

## Git Workflow

`main` — основная ветка интеграции и демонстрации, `feature/*` / `docs/*` — индивидуальные ветки участников (ветка `develop` не используется). Следуй [AGENTS.md](AGENTS.md) и открывай PR напрямую в `main`.

## Agent Skills

Начни с [AGENTS.md](AGENTS.md). В [TEAM.md](TEAM.md) указаны пять путей к SKILL.md. Открой файл вручную при отсутствии автоматического обнаружения.

## Sprint 1 & Roadmap

- [Вертикальный срез Sprint 1 и пять персональных задач](docs/sprint-01.md)
- [Целевая архитектура и план реализации MVP v4.0](docs/architecture-plan-v4.md)

## Security Principles

Данные ученика недоверенные. LLM получает ограниченный контекст и выдаёт структурированную оценку. Доступ к БД, файлам, исполнению произвольного кода и прямой отправке непроверенных реплик LLM закрыт. Тьютор отправляет только прошедшие Firewall ответы. Секреты остаются в локальном окружении, проверка TLS обязательна.

## Current Project Status

- В `main` интегрированы Backend Core + PostgreSQL State Management (`SPRINT1-01`), Binary Search Domain Module (`SPRINT1-05`) и LangGraph Socratic Learning Engine (`SPRINT1-03`).
- На очереди интеграция AI Evaluation + Socratic Firewall (`SPRINT1-02`), Frontend Learning Workspace (`SPRINT1-04`) и развитие по [плану архитектуры v4.0](docs/architecture-plan-v4.md).

## Known Limitations

До слияния `Evaluator` и `SocraticFirewall` (`SPRINT1-02`) создание живой сессии без внедрённых зависимостей возвращает `503 service_unavailable`, а в контейнере `frontend` отображается стартовая страница подключения к API (`http://localhost:3000`). Переход к расширенным контрактам и математическому hard-case из `architecture-plan-v4.md` выполняется поэтапно после согласования схем командой.

## Sber Design & Frontend Kit

Дизайн-материалы из исходного коммита проекта сохранены:

- [Sber design skill](.agents/skills/sber-design/SKILL.md) — поиск и применение рекомендаций бренда.
- [Sber Brand Guide](.agents/skills/sber-design/references/sber-brand-guide.md) — палитра, Nova Dark/Light, Сбер ID, Plasma и типографика.
- [Hackathon Frontend Toolkit](.agents/skills/sber-design/references/hackathon-frontend-toolkit.md) — каталог инструментов и компонентов.
- [Code Templates](.agents/skills/sber-design/references/code-templates.md) — примеры токенов и UI-компонентов.

При реализации Aporia AI действуют утверждённый стек и границы владения из [AGENTS.md](AGENTS.md).
