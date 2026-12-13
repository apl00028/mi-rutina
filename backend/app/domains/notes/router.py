"""Notas del deportista a su entrenador. Quién puede ver qué lo decide la base de datos (RLS)."""
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.auth import AuthenticatedUser, require_user
from app.core.http_client import get_supabase_http_client
from app.domains.exercises.custom_repository import _supabase_config
from app.domains.trainer.router import require_trainer


router = APIRouter(tags=["Notes"])

COLUMNS = "id,body,created_at"


class NoteCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: str = Field(min_length=1, max_length=500)

    @field_validator("body", mode="before")
    @classmethod
    def strip_body(cls, value):
        return value.strip() if isinstance(value, str) else value


class Note(BaseModel):
    id: str
    body: str
    created_at: str


def _headers(user: AuthenticatedUser, key: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {user.access_token}", "apikey": key}


@router.post("/notes", response_model=Note, status_code=status.HTTP_201_CREATED)
async def send_note(note: NoteCreate, user: AuthenticatedUser = Depends(require_user)):
    url, key = _supabase_config()
    try:
        response = await get_supabase_http_client().post(
            f"{url}/rest/v1/athlete_notes",
            headers={**_headers(user, key), "Prefer": "return=representation"},
            params={"select": COLUMNS},
            json={"body": note.body},
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not send the note") from exc
    return response.json()[0]


@router.get("/trainer/athletes/{athlete_id}/notes", response_model=list[Note])
async def list_athlete_notes(athlete_id: UUID, trainer: AuthenticatedUser = Depends(require_trainer)):
    url, key = _supabase_config()
    try:
        response = await get_supabase_http_client().get(
            f"{url}/rest/v1/athlete_notes",
            headers=_headers(trainer, key),
            params={
                "select": COLUMNS,
                "athlete_id": f"eq.{athlete_id}",
                "order": "created_at.desc",
                "limit": "20",
            },
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not load the notes") from exc
    return response.json()
