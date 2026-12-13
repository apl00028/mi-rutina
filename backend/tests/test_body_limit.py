from fastapi import FastAPI, Request
from fastapi.testclient import TestClient

from app.core.body_limit import BodyLimitMiddleware


def _client():
    app = FastAPI()
    app.add_middleware(BodyLimitMiddleware, max_bytes=10)

    @app.post("/echo")
    async def echo(request: Request):
        return {"size": len(await request.body())}

    return TestClient(app)


def test_accepts_small_bodies():
    assert _client().post("/echo", content=b"12345").json() == {"size": 5}


def test_rejects_declared_large_bodies():
    assert _client().post("/echo", content=b"x" * 11).status_code == 413


def test_rejects_large_chunked_bodies():
    response = _client().post("/echo", content=iter([b"x" * 6, b"x" * 6]))
    assert response.status_code == 413
