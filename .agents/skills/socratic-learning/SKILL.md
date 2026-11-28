---
name: socratic-learning
description: Помогает реализовать LangGraph + Socratic Learning Engine в принадлежащих Никита модулях Aporia AI.
---

# AI Architect / Learning Engine

Владелец — Никита. Компетенции — LangGraph, конечные автоматы, сократовский диалог, adaptive learning, knowledge graph, student modeling, hint engine, completion gates.

## Зона записи

`backend/app/tutor/`, `backend/app/orchestration/`, `backend/tests/tutor/`, `backend/tests/orchestration/`, `docs/pedagogy.md`

## Ответственность и архитектура

Открой [AGENTS.md](../../../AGENTS.md), [контракты](../../../docs/contracts.md) и [задачу](../../../docs/tasks/nikita.md).
Реализуй LangGraph + Socratic Learning Engine. Воспроизводи переходы на одинаковых входах. Используй PostgreSQL-снимок как единственное постоянное состояние.
Егор поставляет Evaluation и Firewall, Ваня — DomainEvidence и банк, Артём связывает DI.

## Тесты и критерии готовности

    cd backend && uv run --locked pytest tests/tutor tests/orchestration

Извлечение ответа сохраняет помощь и прогресс. Завершение требует предметных свидетельств, самостоятельного решения и переноса. В отчёте указывай фактически запущенные проверки.

## Запреты

Чужие файлы, несогласованные общие схемы, секреты, раскрытие эталона и фабрикация результатов запрещены.

## Отчёт

Укажи участника, ID задачи, текущую ветку, изменённые файлы, реализованное, фактические тесты, ограничения, зависимости от коллег и рекомендуемый следующий шаг.
