from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

from app.core.auth import AuthenticatedUser, require_user
from main import app

URL = "app.domains.notes.router"
ROW = {"id": "n1", "body": "Me molesta la rodilla", "created_at": "2026-12-13T20:00:00Z"}


def _user(role="user"):
    return AuthenticatedUser(id="user-1", email="a@b.es", access_token="token", role=role)


def _client(method, payload):
    client = MagicMock()
    response = MagicMock()
    response.json.return_value = payload
    setattr(client, method, AsyncMock(return_value=response))
    return client


def test_send_note_trims_text_and_lets_the_database_set_the_author():
    app.dependency_overrides[require_user] = _user
    supabase = _client("post", [ROW])
    try:
        with patch(f"{URL}._supabase_config", return_value=("https://x", "key")), \
                patch(f"{URL}.get_supabase_http_client", return_value=supabase):
            response = TestClient(app).post("/api/v1/notes", json={"body": "  Me molesta la rodilla  "})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 201
    assert supabase.post.call_args.kwargs["json"] == {"body": "Me molesta la rodilla"}


def test_empty_notes_and_extra_fields_are_rejected():
    app.dependency_overrides[require_user] = _user
    try:
        client = TestClient(app)
        assert client.post("/api/v1/notes", json={"body": "   "}).status_code == 422
        assert client.post("/api/v1/notes", json={"body": "a", "athlete_id": "x"}).status_code == 422
    finally:
        app.dependency_overrides.clear()


def test_only_trainers_read_an_athlete_notes():
    app.dependency_overrides[require_user] = _user
    try:
        response = TestClient(app).get("/api/v1/trainer/athletes/00000000-0000-0000-0000-000000000001/notes")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403
