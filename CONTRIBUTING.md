# Работа с репозиторием

    git clone --branch main https://github.com/vacuum-xvx/sber-ai.git
    cd sber-ai

Следуй [Quick Start](README.md#quick-start), прочитай [AGENTS.md](AGENTS.md), целевой план [docs/architecture-plan-v4.md](docs/architecture-plan-v4.md) и открой свой skill и задачу из [TEAM.md](TEAM.md).

Каждая задача выполняется в индивидуальной ветке от актуального `origin/main` (ветка `develop` не используется). При общей рабочей машине используй отдельный Git worktree на участника.

    git fetch origin
    git switch -c feature/egor/sprint-01-ai origin/main

Если ветка уже существует локально или в `origin`, переключись на неё через `git switch`. Подведи текущие изменения к завершённому состоянию перед переключением. Соблюдай границы владения. Общий контракт и backend-зависимости меняет Артём по согласованию. Конфликты между зонами передавай Tech Lead.

Перед коммитом запусти проверки своей зоны, проверь `git status`, `git diff` и `git diff --cached`. Добавляй конкретные пути. Укажи тип, область и ID задачи, например «feat(ai): implement evaluator for SPRINT1-02». Отправь свою ветку и открой PR напрямую в `main` по шаблону. После проверки Team Lead выполняет слияние. Прямые push в `main`, force push и переписывание истории запрещены.
