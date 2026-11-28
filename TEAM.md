# Команда Aporia AI

| Участник и роль | Ветка Sprint 1 | Задача | Skill |
| --- | --- | --- | --- |
| Артём — Tech Lead / Backend / Infrastructure | `feature/artem/sprint-01-backend` | [SPRINT1-01](docs/tasks/artem.md) | [backend-architect](.agents/skills/backend-architect/SKILL.md) |
| Егор — AI Engineer / LLM Security | `feature/egor/sprint-01-ai` | [SPRINT1-02](docs/tasks/egor.md) | [llm-security](.agents/skills/llm-security/SKILL.md) |
| Никита — AI Architect / Learning Engine | `feature/nikita/sprint-01-tutor` | [SPRINT1-03](docs/tasks/nikita.md) | [socratic-learning](.agents/skills/socratic-learning/SKILL.md) |
| Макс — Frontend / UX/UI | `feature/max/sprint-01-frontend` | [SPRINT1-04](docs/tasks/max.md) | [frontend-workspace](.agents/skills/frontend-workspace/SKILL.md) |
| Ваня — Domain Engineer / QA | `feature/vanya/sprint-01-domain` | [SPRINT1-05](docs/tasks/vanya.md) | [domain-evaluation](.agents/skills/domain-evaluation/SKILL.md) |

Точные разрешённые пути указаны в [AGENTS.md](AGENTS.md#team-ownership) и в персональных задачах.
Артём согласует с командой изменения contracts-v1 и backend-зависимостей.
Сначала участники сверяют интерфейсы и предметные коды. Затем Ваня и Егор поставляют компоненты, Никита связывает их в графе, Артём интегрирует API и хранилище. Макс работает параллельно по публичным DTO.
Конфликты владения и интеграции решает Team Lead через PR в develop.
