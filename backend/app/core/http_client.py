from __future__ import annotations

import asyncio

import httpx


# Recién iniciada la sesión, Supabase puede rechazar el token unos instantes
# por un desfase de reloj (PGRST303). Se espera y se reintenta una vez.
FRESH_TOKEN_DELAY_SECONDS = 1.5


async def get_with_fresh_token_retry(client, url, **kwargs):
    response = await client.get(url, **kwargs)

    if response.status_code == 401 and "PGRST303" in (
        response.headers.get("proxy-status", "") + response.text
    ):
        await asyncio.sleep(FRESH_TOKEN_DELAY_SECONDS)
        response = await client.get(url, **kwargs)

    return response


_supabase_http_client: (
    httpx.AsyncClient | None
) = None


def get_supabase_http_client(
) -> httpx.AsyncClient:
    global _supabase_http_client

    if (
        _supabase_http_client is None
        or _supabase_http_client.is_closed
    ):
        _supabase_http_client = (
            httpx.AsyncClient(
                timeout=10.0
            )
        )

    return _supabase_http_client


async def close_supabase_http_client(
) -> None:
    global _supabase_http_client

    if _supabase_http_client is None:
        return

    if not _supabase_http_client.is_closed:
        await _supabase_http_client.aclose()

    _supabase_http_client = None
