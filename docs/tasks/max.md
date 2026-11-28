# SPRINT1-04 · Frontend Learning Workspace

Владелец — **Макс**, Frontend / UX/UI.
Ветка — `feature/max/sprint-01-frontend`.

## Цель и skill

Реализовать Frontend Learning Workspace для вертикального среза бинарного поиска.
Открой [AGENTS.md](../../AGENTS.md), [frontend-workspace](../../.agents/skills/frontend-workspace/SKILL.md) и [contracts-v1](../contracts.md).

## Разрешённые файлы

`frontend/`, `docs/frontend.md`

## Запрещённые файлы

Все пути вне перечисленной зоны принадлежат коллегам или требуют согласования с Tech Lead. Общие контракты и backend-зависимости меняет Артём после согласования с командой.

## Зависимости

Артём поставляет HTTP API. До интеграции используй публичные DTO contracts-v1 и маркированные mock-данные.

## Подзадачи

- Собери Next.js workspace с чатом, картой знаний и интерактивным массивом.
- Реализуй TanStack Query API client и Zustand UI state.
- Добавь loading/error states, responsive layout и восстановление сессии.
- Предусмотри явно обозначенный mock API и frontend smoke tests.

## Критерии готовности

Сессия восстанавливается по публичным снимку и истории. Визуализация выполняет действия ученика и сохраняет скрытые шаги. Управление доступно с клавиатуры. Выполнены проверки и оформлен PR в develop с реальными результатами.

## Команды тестирования

    cd frontend && npm run lint && npm run typecheck && npm run build && npm test

## Персональный промпт

> Ты работаешь за Макс над SPRINT1-04 в ветке feature/max/sprint-01-frontend. Прочитай AGENTS.md, явно открой .agents/skills/frontend-workspace/SKILL.md, прочитай docs/contracts.md и этот файл задачи. Проверь статус и существующий код. Реализуй подзадачи в разрешённых путях. Храни серверный снимок в TanStack Query и локальное состояние интерфейса в Zustand. Соблюдай нейтральные метки скрытых навыков. Сохрани contracts-v1. Запусти указанные проверки и просмотри diff. Укажи участника, ID задачи, текущую ветку, изменённые файлы, реализованное, фактические тесты, ограничения, зависимости от коллег и рекомендуемый следующий шаг.
