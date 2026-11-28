.PHONY: up down logs build test backend-test frontend-check migrate

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

build:
	docker compose build

test: backend-test frontend-check

backend-test:
	cd backend && uv run --locked ruff check .
	cd backend && uv run --locked pytest

frontend-check:
	npm --prefix frontend run lint
	npm --prefix frontend run typecheck
	npm --prefix frontend run build
	npm --prefix frontend test

# Sprint 0 configures Alembic. Session and message revisions arrive in Sprint 1.
migrate:
	docker compose exec backend alembic upgrade head
