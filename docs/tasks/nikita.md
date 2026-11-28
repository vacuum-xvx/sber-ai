# SPRINT1-03 · LangGraph + Socratic Learning Engine

Владелец — **Никита**, AI Architect / Learning Engine.
Ветка — `feature/nikita/sprint-01-tutor`.

## Цель и skill

Реализовать LangGraph + Socratic Learning Engine для вертикального среза бинарного поиска.
Открой [AGENTS.md](../../AGENTS.md), [socratic-learning](../../.agents/skills/socratic-learning/SKILL.md) и [contracts-v1](../contracts.md).

## Разрешённые файлы

`backend/app/tutor/`, `backend/app/orchestration/`, `backend/tests/tutor/`, `backend/tests/orchestration/`, `docs/pedagogy.md`

## Запрещённые файлы

Все пути вне перечисленной зоны принадлежат коллегам или требуют согласования с Tech Lead. Общие контракты и backend-зависимости меняет Артём после согласования с командой.

## Зависимости

Егор поставляет Evaluation и Firewall, Ваня — DomainEvidence и банк, Артём связывает DI.

## Подзадачи

- Реализуй LangGraph state graph и TurnRunner поверх SessionState.
- Определи граф учебных навыков и детерминированные переходы H0–H5.
- Добавь выбор вопроса, remediation и обнаружение зацикливания.
- Фиксируй фактическую помощь и добавь правила завершения и unit tests.

## Критерии готовности

Извлечение ответа сохраняет помощь и прогресс. Завершение требует предметных свидетельств, самостоятельного решения и переноса. Выполнены проверки и оформлен PR в develop с реальными результатами.

## Команды тестирования

    cd backend && uv run --locked pytest tests/tutor tests/orchestration

## Персональный промпт

> Ты работаешь за Никита над SPRINT1-03 в ветке feature/nikita/sprint-01-tutor. Прочитай AGENTS.md, явно открой .agents/skills/socratic-learning/SKILL.md, прочитай docs/contracts.md и этот файл задачи. Проверь статус и существующий код. Реализуй подзадачи в разрешённых путях. Воспроизводи переходы на одинаковых входах. Используй PostgreSQL-снимок как единственное постоянное состояние. Сохрани contracts-v1. Запусти указанные проверки и просмотри diff. Укажи участника, ID задачи, текущую ветку, изменённые файлы, реализованное, фактические тесты, ограничения, зависимости от коллег и рекомендуемый следующий шаг.
