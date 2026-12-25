from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class LessonPlanRead(BaseModel):
    id: int
    method_key: str
    method_name: str
    title: str
    summary: str
    content: dict[str, Any]


class LessonPlanObjectivesUpdate(BaseModel):
    knowledge: list[str]
    skills: list[str]
    attitude: list[str]


class LessonProcessStageUpdate(BaseModel):
    stage: str = Field(default="", max_length=200)
    minutes: int = Field(default=0, ge=0, le=600)
    teacher: str = Field(default="", max_length=4000)
    student: str = Field(default="", max_length=4000)
    intent: str = Field(default="", max_length=4000)


class LessonHomeworkUpdate(BaseModel):
    basic: list[str]
    extended: list[str]


class LessonPlanContentUpdate(BaseModel):
    duration: str = Field(default="", max_length=100)
    objectives: LessonPlanObjectivesUpdate
    key_points: list[str]
    difficulties: list[str]
    materials: list[str]
    process: list[LessonProcessStageUpdate]
    blackboard: list[str]
    homework: LessonHomeworkUpdate
    assessment: list[str]


class LessonPlanUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    summary: str = Field(default="", max_length=4000)
    content: LessonPlanContentUpdate


class LessonPlanSetRead(BaseModel):
    id: int
    textbook_id: int
    chapter_id: int
    status: str
    provider: str | None = None
    model: str | None = None
    error_code: str | None = None
    error_message: str | None = None
    selected_plan_id: int | None = None
    created_at: datetime
    completed_at: datetime | None = None
    plans: list[LessonPlanRead] = Field(default_factory=list)


class SlideInput(BaseModel):
    layout: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=300)
    bullets: list[str] = Field(default_factory=list)
    notes: str = Field(default="", max_length=5000)
    source: str = Field(default="", max_length=500)


class PresentationSlideRead(SlideInput):
    id: int
    order_index: int


class PresentationRead(BaseModel):
    id: int
    textbook_id: int
    chapter_id: int
    lesson_plan_id: int
    title: str
    theme: str
    status: str
    created_at: datetime
    updated_at: datetime
    slides: list[PresentationSlideRead] = Field(default_factory=list)


class PresentationUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    theme: str = Field(default="classroom-clean", max_length=50)
    slides: list[SlideInput] = Field(min_length=1)


class PresentationCreateRequest(BaseModel):
    theme: str = Field(default="classroom-clean", max_length=50)


class SelectPlanRequest(BaseModel):
    plan_id: int


class PresentationSummary(BaseModel):
    id: int
    title: str
    textbook_id: int
    textbook_title: str
    chapter_id: int
    chapter_title: str
    slide_count: int
    created_at: datetime
    updated_at: datetime
