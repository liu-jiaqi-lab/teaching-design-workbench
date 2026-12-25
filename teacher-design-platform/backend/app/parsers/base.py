from __future__ import annotations

from dataclasses import dataclass, field


class PdfParseError(Exception):
    """可预期的 PDF 解析失败，错误码会写入任务和教材记录。"""

    def __init__(self, code: str, message: str, page_count: int | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.page_count = page_count


class ParsePaused(Exception):
    """解析被用户暂停；不写半成品，任务回到 queued。"""


@dataclass(frozen=True)
class ParsedChapter:
    key: int
    parent_key: int | None
    level: int
    node_type: str
    title: str
    original_title: str
    page_start: int
    page_end: int
    page_label_start: str | None
    page_label_end: str | None
    order_index: int
    original_order_index: int
    source_locator: dict
    confidence: float
    source_kind: str = "pdf_outline"


@dataclass(frozen=True)
class ParsedFragment:
    chapter_key: int | None
    source_order: int
    page_no: int
    page_label: str | None
    block_index: int
    seq_in_chapter: int | None
    block_type: str
    text: str
    text_sha256: str
    bbox: list[float] | None
    source_locator: dict
    extractor: str = "pymupdf"


@dataclass
class ParsedDocument:
    page_count: int
    chapters: list[ParsedChapter]
    fragments: list[ParsedFragment]
    warnings: list[str] = field(default_factory=list)
    engine: str = "pymupdf"
