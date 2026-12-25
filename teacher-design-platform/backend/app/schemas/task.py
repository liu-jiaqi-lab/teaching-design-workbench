from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TaskResult(BaseModel):
    page_count: int | None = None
    chapter_count: int
    fragment_count: int
    unassigned_fragment_count: int = 0
    warnings: list[str] = Field(default_factory=list)


class TaskRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_type: str
    status: str
    progress: int
    error_code: str | None = None
    error_message: str | None = None
    started_at: datetime | None = None
    finished_at: datetime | None = None
    created_at: datetime
    result: TaskResult | None = None
