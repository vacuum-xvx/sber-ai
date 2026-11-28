# SPRINT1-02 · AI Evaluation + Socratic Firewall

Владелец — **Егор**, AI Engineer / LLM Security.
Ветка — `feature/egor/sprint-01-ai`.

## Цель и skill

Реализовать AI Evaluation + Socratic Firewall для вертикального среза бинарного поиска.
Открой [AGENTS.md](../../AGENTS.md), [llm-security](../../.agents/skills/llm-security/SKILL.md) и [contracts-v1](../contracts.md).

## Разрешённые файлы

`backend/app/ai/`, `backend/app/security/`, `backend/tests/ai/`, `backend/tests/security/`, `docs/ai.md`

## Запрещённые файлы

Все пути вне перечисленной зоны принадлежат коллегам или требуют согласования с Tech Lead. Общие контракты и backend-зависимости меняет Артём после согласования с командой.

## Зависимости

Ваня поставляет безопасные вопросы, Никита передаёт TutorAction, Артём внедряет реализации.

## Подзадачи

- Определи LLM Provider protocol и реализуй GigaChat adapter с TLS, таймаутом и Mock Provider.
- Проверяй structured Evaluation, классифицируй intent и misconceptions. Обрабатывай инъекции и ошибки провайдера.
- Реализуй safe question renderer и fallback из доверенных вопросов.
- Добавь security tests. Реальный GigaChat тестируй отдельно с credentials.

## Критерии готовности

Повреждённый или недоверенный вывод приводит к безопасному fallback. Тесты проходят без API key. Выполнены проверки и оформлен PR в develop с реальными результатами.

## Команды тестирования

    cd backend && uv run --locked pytest tests/ai tests/security

## Персональный промпт

> Ты работаешь за Егор над SPRINT1-02 в ветке feature/egor/sprint-01-ai. Прочитай AGENTS.md, явно открой .agents/skills/llm-security/SKILL.md, прочитай docs/contracts.md и этот файл задачи. Проверь статус и существующий код. Реализуй подзадачи в разрешённых путях. Передавай провайдеру минимум данных. Возвращай Evaluation, а видимый вопрос формируй только из проверенных шаблонов. Сохрани contracts-v1. Запусти указанные проверки и просмотри diff. Укажи участника, ID задачи, текущую ветку, изменённые файлы, реализованное, фактические тесты, ограничения, зависимости от коллег и рекомендуемый следующий шаг.
