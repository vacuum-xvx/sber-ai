# Работа с репозиторием

    git clone --branch develop https://github.com/vacuum-xvx/sber-ai.git
    cd sber-ai

Следуй [Quick Start](README.md#quick-start), прочитай [AGENTS.md](AGENTS.md) и открой свой skill и задачу из [TEAM.md](TEAM.md).

Артём создаёт пять веток сразу после слияния bootstrap PR от одного SHA develop. Сначала выполни команды для своей ветки из таблицы в TEAM.md по образцу ниже. При общей рабочей машине используй отдельный Git worktree на участника.

    git fetch origin
    git switch --track origin/feature/egor/sprint-01-ai

Если ветка уже существует локально, переключись на неё через git switch. Подведи текущие изменения к завершённому состоянию перед переключением. Соблюдай границы владения. Общий контракт и backend-зависимости меняет Артём по согласованию. Конфликты между зонами передавай Tech Lead.

Перед коммитом запусти проверки своей зоны, проверь git status, git diff и git diff --cached. Добавляй конкретные пути. Укажи тип, область и ID задачи, например «feat(ai): implement evaluator for SPRINT1-02». Отправь свою ветку и открой PR в develop по шаблону. После проверки Team Lead выполняет интеграцию. main предназначена для стабильной демонстрации. Прямые push в main, force push и переписывание истории запрещены.

## Инициализация веток Артёмом после слияния

Проверь, что origin/develop содержит изменения bootstrap PR. Запускай команды из чистого клона с правом создать ветки. Отправка SHA по именованному ref создаёт удалённые ветки без смены текущей ветки. При ошибке остановись и проверь её перед повтором.

    git fetch origin || exit 1
    base=$(git rev-parse origin/develop) || exit 1
    for branch in feature/artem/sprint-01-backend feature/egor/sprint-01-ai feature/nikita/sprint-01-tutor feature/max/sprint-01-frontend feature/vanya/sprint-01-domain; do
      existing=$(git ls-remote --heads origin "refs/heads/$branch") || exit 1
      if [ -z "$existing" ]; then
        git push origin "$base:refs/heads/$branch" || exit 1
      fi
    done
