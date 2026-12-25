from __future__ import annotations

from enum import Enum


class TextbookStatus(str, Enum):
    PENDING = "pending"
    PARSING = "parsing"
    PENDING_REVIEW = "pending_review"
    COMPLETED = "completed"
    FAILED = "failed"


class ChapterNodeType(str, Enum):
    UNIT = "unit"
    CHAPTER = "chapter"
    SECTION = "section"


class ChapterSourceKind(str, Enum):
    PDF_OUTLINE = "pdf_outline"
    PDF_HEADING = "pdf_heading"
    DOCX_HEADING = "docx_heading"
    MANUAL = "manual"


class ChapterReviewStatus(str, Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"


class TaskType(str, Enum):
    PARSE_TEXTBOOK = "parse_textbook"


class TaskStatus(str, Enum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELED = "canceled"
