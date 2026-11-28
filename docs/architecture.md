# Архитектура Aporia AI

Первый модуль — бинарный поиск. Ученик отрабатывает семь навыков и формулирует решение самостоятельно. Система помнит ошибки, шаги, помощь и контекст текущей сессии. Учебные ответы состоят из адаптивных вопросов, а вывод тьютора проходит защиту от раскрытия решения.

    Next.js → FastAPI → LangGraph → проверенный ответ → FastAPI → Next.js
                   ↕         ├─ Evaluator → LLM Provider → GigaChat
              PostgreSQL     ├─ Предметный валидатор
                             ├─ Детерминированная политика
                             └─ Socratic Firewall

FastAPI загружает снимок и через DI передаёт ход в граф Никиты. Егор поставляет структурированную интерпретацию и renderer. Модуль Вани проверяет предметные свидетельства, учебная политика предлагает переход и выбирает вопрос. При отклонении ответа граф фиксирует фактический fallback и сохраняет исходный учебный прогресс. Артём атомарно сохраняет историю и согласованный снимок в PostgreSQL с проверкой revision. Вызов LLM выполняется до транзакции записи. Повтор запроса читает сохранённый результат.

LLM получает минимальный контекст для классификации. Ему закрыты доступ к БД, файловой системе, исполнению кода, отправке реплик и записи состояния. Вопросы из банка Вани проходят Firewall. Освоение опирается на предметные свидетельства, завершение требует самостоятельного решения и проверки переноса.

В Sprint 0 работают стартовая страница и liveness. В сети Compose база доступна как postgres, backend как backend. Браузер вызывает опубликованный URL http://localhost:8000. Запуск backend ждёт healthcheck PostgreSQL. Liveness проверяет FastAPI, а миграции возвращают ошибки подключения вызывающей стороне.

## Совместимость

Next.js 16 требует Node.js 20.9+ и TypeScript 5.1+. Проект использует Node.js 22 и отдельный ESLint CLI. FastAPI работает с Pydantic v2. SQLAlchemy 2.0 использует create_async_engine и asyncpg. Alembic выполняет миграции через run_sync. LangGraph 1.x запускается на Python 3.12. Точные версии фиксируют backend/uv.lock и frontend/package-lock.json.

- [Next.js Installation](https://nextjs.org/docs/app/getting-started/installation)
- [FastAPI Pydantic v2](https://fastapi.tiangolo.com/how-to/migrate-from-pydantic-v1-to-pydantic-v2/)
- [SQLAlchemy PostgreSQL](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html#asyncpg)
- [Alembic asyncio](https://alembic.sqlalchemy.org/en/latest/cookbook.html#using-asyncio-with-alembic)
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
