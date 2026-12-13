import asyncio

import httpx

from app.core import http_client


def _run(responses, monkeypatch):
    monkeypatch.setattr(http_client, "FRESH_TOKEN_DELAY_SECONDS", 0)
    calls = []

    def handler(request):
        calls.append(request)
        return responses[len(calls) - 1]

    async def go():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(handler)
        ) as client:
            return await http_client.get_with_fresh_token_retry(
                client, "https://example.test/rest"
            )

    return asyncio.run(go()).status_code, len(calls)


def test_retries_a_just_issued_token_once(monkeypatch):
    rejected = httpx.Response(
        401, headers={"proxy-status": "PostgREST; error=PGRST303"}
    )
    assert _run([rejected, httpx.Response(200)], monkeypatch) == (200, 2)


def test_does_not_retry_other_rejections(monkeypatch):
    assert _run([httpx.Response(401)], monkeypatch) == (401, 1)
