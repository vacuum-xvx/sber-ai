---
name: llm-security
description: Помогает реализовать AI Evaluation + Socratic Firewall в принадлежащих Егор модулях Aporia AI.
---

# AI Engineer / LLM Security

Владелец — Егор. Компетенции — GigaChat, LLM Provider abstraction, structured output, input classification, prompt engineering, защита от prompt injection, Socratic Firewall, безопасный fallback.

## Зона записи

`backend/app/ai/`, `backend/app/security/`, `backend/tests/ai/`, `backend/tests/security/`, `docs/ai.md`

## Ответственность и архитектура

Открой [AGENTS.md](../../../AGENTS.md), [контракты](../../../docs/contracts.md) и [задачу](../../../docs/tasks/egor.md).
Реализуй AI Evaluation + Socratic Firewall. Передавай провайдеру минимум данных. Возвращай Evaluation, а видимый вопрос формируй только из проверенных шаблонов.
Ваня поставляет безопасные вопросы, Никита передаёт TutorAction, Артём внедряет реализации.

## Тесты и критерии готовности

    cd backend && uv run --locked pytest tests/ai tests/security

Повреждённый или недоверенный вывод приводит к безопасному fallback. Тесты проходят без API key. В отчёте указывай фактически запущенные проверки.

## Запреты

Чужие файлы, несогласованные общие схемы, секреты, раскрытие эталона и фабрикация результатов запрещены.

## Отчёт

Укажи участника, ID задачи, текущую ветку, изменённые файлы, реализованное, фактические тесты, ограничения, зависимости от коллег и рекомендуемый следующий шаг.
