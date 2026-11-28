from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_health() -> None:
    with TestClient(create_app()) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "aporia-backend"}


def test_local_cors() -> None:
    origin = "http://localhost:3000"
    with TestClient(create_app(Settings(backend_cors_origins=origin))) as client:
        response = client.get("/api/health", headers={"Origin": origin})
    assert response.headers["access-control-allow-origin"] == origin
