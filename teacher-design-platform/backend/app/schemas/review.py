from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.textbook import TextbookRead


class ChapterNodeIn(BaseModel):
    id: int | None = None
    node_type: Literal["unit", "chapter", "section"]
    title: str = Field(min_length=1, max_length=300)
    page_start: int | None = None
    page_end: int | None = None
    children: list["ChapterNodeIn"] = Field(default_factory=list)


class TocSaveRequest(BaseModel):
    chapters: list[ChapterNodeIn] = Field(default_factory=list)


ChapterNodeIn.model_rebuild()


class ChapterRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    textbook_id: int
    parent_id: int | None
    node_type: str
    title: str
    original_title: str | None
    order_index: int
    page_start: int | None
    page_end: int | None
    page_label_start: str | None
    page_label_end: str | None
    source_kind: str
    confidence: float | None
    review_status: str
    is_manual: bool


class FragmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    chapter_id: int | None
    page_no: int | None
    page_label: str | None
    block_index: int
    seq_in_chapter: int | None
    block_type: str
    text: str
    bbox_json: str | None
    source_locator_json: str
    extractor: str


class ReviewData(BaseModel):
    textbook: TextbookRead
    chapters: list[ChapterRead]
    fragments: list[FragmentRead]


class ChapterDetail(BaseModel):
    textbook: TextbookRead
    chapter: ChapterRead
    breadcrumb: list[ChapterRead]
    fragments: list[FragmentRead]
    previous: ChapterRead | None = None
    next: ChapterRead | None = None


class ReviewCompleteResult(BaseModel):
    textbook: TextbookRead
    chapter_count: int
