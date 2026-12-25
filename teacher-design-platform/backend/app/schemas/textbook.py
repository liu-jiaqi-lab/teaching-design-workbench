from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.task import TaskRead


class TextbookRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    subject: str
    stage: str
    edition: str
    volume: str

    original_filename: str
    file_ext: str
    file_size_bytes: int
    page_count: int | None = None

    status: str
    parse_paused: bool = False
    parsed_at: datetime | None = None
    reviewed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class TextbookDetail(TextbookRead):
    file_sha256: str
    mime_type: str
    parse_engine: str | None = None
    parse_error_code: str | None = None
    parse_error_message: str | None = None
    rights_confirmed: bool
    rights_note: str | None = None
    latest_task: TaskRead | None = None
