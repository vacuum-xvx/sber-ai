# Aporia AI

<p align="center">
  <img src="public/assets/ifi-mascot-full.jpg" alt="ИФИ — маскот Aporia AI" width="180" />
</p>

<p align="center">
  <strong>Сократовский AI-тьютор, который помогает ученику самостоятельно разобраться в теме.</strong>
</p>

<p align="center">
  <a href="https://github.com/vacuum-xvx/sber-ai/actions/workflows/ci.yml"><img src="https://github.com/vacuum-xvx/sber-ai/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/FastAPI-PostgreSQL-009688?logo=fastapi&logoColor=white" alt="FastAPI and PostgreSQL">
  <img src="https://img.shields.io/badge/AI-GigaChat-21A038" alt="GigaChat">
</p>

**Aporia AI** ведёт учебный диалог адаптивными вопросами вместо готовых решений. Рабочая версия включает каталог занятий по информатике, высшей математике и физике, проверку прогресса и персональные учебные диалоги.

## Как устроено обучение

```mermaid
flowchart LR
    A[Ответ ученика] --> B[API и сессия]
    B --> C[Проверка намерения и входа]
    C --> D[Предметная проверка]
    D --> E[Педагогическая политика]
    E --> F[Сократовский вопрос]
    F --> G[Проверка ответа и безопасности]
    G --> H[Обновление прогресса]
    H --> I[PostgreSQL]
    H --> J[Интерфейс]
    J --> A
```

Правильность ответа подтверждает предметный валидатор. Уровень помощи и переход к следующему навыку определяет детерминированная политика. Сессия завершается после самостоятельного ответа и проверки переноса навыка. Запрос готового ответа получает наводящий вопрос. Сообщения ученика считаются недоверенными данными.

## Архитектура

```mermaid
flowchart TB
    UI[React и TypeScript · Vite] --> API[FastAPI]
    API --> FW[Входной firewall]
    FW --> RUN[Оркестрация учебного хода]
    RUN --> EVAL[Оценка ответа]
    RUN --> DOMAIN[Предметный валидатор]
    RUN --> POLICY[Педагогическая политика]
    POLICY --> OUT[Проверка ответа перед отправкой]
    OUT --> UI
    API --> DB[(PostgreSQL)]
    AI[GigaChat через LLM Provider] <--> RUN
    AI --> OUT
    COURSE[Персональные планы и диалоги] --> API
```

Backend — модульный монолит. PostgreSQL хранит состояние сессии, историю и персональные учебные материалы. API использует ревизии и идемпотентность для безопасной записи ходов. Непроверенный вывод модели не отправляется в чат.

## Текущие возможности

- Занятия каталога по информатике, математике и физике с проверкой решения и отдельным заданием на перенос.
- Тренажёр бинарного поиска с предметной проверкой и картой семи навыков.
- Адаптивные вопросы с уровнями помощи `H0–H5`.
- Персональные курсы, планы обучения и диалоги по учебным материалам.
- Вход через провайдеров аутентификации, включая Сбер ID и Telegram.
- Проверка сообщений и ответов тьютора защитными контурами.

## Технологии

| Область | Технологии |
| --- | --- |
| Интерфейс каталога | React 19, TypeScript, Vite, Tailwind CSS, Lucide |
| Дополнительный frontend workspace | Next.js, React, TypeScript, Playwright |
| Backend | Python 3.12, FastAPI, Pydantic v2, LangGraph |
| Данные | PostgreSQL, SQLAlchemy 2, Alembic |
| AI | GigaChat через единый слой провайдера |
| Проверки и запуск | pytest, Playwright, Docker Compose, GitHub Actions |

## Структура репозитория

```text
src/                    Основной интерфейс каталога на Vite и React
public/                 Изображения и брендовые ресурсы
backend/app/            API, контракты, предметная логика и оркестрация
backend/alembic/        Миграции базы данных
backend/tests/          Backend-тесты
frontend/               Next.js workspace и Playwright smoke-тесты
evaluation/             Учебные сценарии и наборы оценки
docs/                   Архитектура, контракты и план развития
.github/workflows/      CI для backend и frontend workspace
```

## Быстрый запуск

Нужны Docker Compose и файл `.env` на основе `.env.example`.

```bash
cp .env.example .env
docker compose up --build
```

Откройте интерфейс на [localhost:3000](http://localhost:3000), API на [localhost:8000](http://localhost:8000), проверку доступности на [localhost:8000/api/health](http://localhost:8000/api/health). Для персональных планов и диалогов настройте вход и `GIGACHAT_CREDENTIALS`.

### Интерфейс на хосте

Корневой Vite-интерфейс обращается к backend через прокси. По умолчанию используется `http://localhost:8000`.

```bash
npm ci
npm run dev
```

Backend запускается отдельно из каталога `backend`.

```bash
cd backend
uv sync --locked --python 3.12
uv run --locked uvicorn app.main:app --reload --port 8000
```

### Next.js workspace

Каталог `frontend/` содержит отдельный Next.js workspace.

```bash
cd frontend
npm ci
npm run dev
```

## Проверки

Запустить backend-тесты:

```bash
cd backend
uv run --locked ruff check .
uv run --locked pytest
```

Запустить проверки Next.js workspace:

```bash
cd frontend
npm ci
npm run lint
npm run typecheck
npm run build
npx playwright install --with-deps --only-shell chromium
npm test
```

## Документация

- [Архитектура и контракты API](docs/architecture.md)
- [Контракты модулей и API](docs/contracts.md)
- [План архитектуры MVP v4.0](docs/architecture-plan-v4.md)
- [Sprint 1 и задачи команды](docs/sprint-01.md)
- [Владение модулями и правила разработки](AGENTS.md)
- [Команда](TEAM.md)

## Безопасность и ограничения

Сообщения и файлы ученика — недоверенные данные. LLM не имеет прямого доступа к базе данных, файловой системе или исполнению произвольного кода. Секреты хранятся локально вне Git. Для GigaChat обязательна проверка TLS. Реальный вызов GigaChat требует собственных credentials.

Продукт развивается итерациями. Описание целевой архитектуры и ещё не подключённых компонентов см. в [плане MVP v4.0](docs/architecture-plan-v4.md). Статус интеграции компонентов фиксируется в [задачах Sprint 1](docs/sprint-01.md).

## Вклад в проект

Работа ведётся в отдельных ветках с pull request напрямую в `main`. Перед изменениями прочитайте [AGENTS.md](AGENTS.md) и соответствующую инструкцию в `.agents/skills/`.

## Лицензия

Лицензионный файл в репозитории пока не добавлен.
