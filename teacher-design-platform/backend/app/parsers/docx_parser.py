from __future__ import annotations

import hashlib
import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from pathlib import Path

import docx
from docx.document import Document as DocxDocument
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

from app.parsers.base import (
    ParsePaused,
    ParsedChapter,
    ParsedDocument,
    ParsedFragment,
    PdfParseError,
)

MAX_TITLE_LENGTH = 300


@dataclass
class _BlockMeta:
    kind: str
    paragraph: Paragraph | None
    table: Table | None
    paragraph_index: int | None
    table_index: int | None
    style_name: str
    heading_level: int


@dataclass
class _Heading:
    key: int
    level: int
    title: str
    paragraph_index: int
    style_name: str
    parent_key: int | None
    order_index: int
    original_order_index: int


def _iter_block_items(document: DocxDocument) -> Iterator[Paragraph | Table]:
    body = document.element.body
    for child in body.iterchildren():
        if child.tag == qn("w:p"):
            yield Paragraph(child, document)
        elif child.tag == qn("w:tbl"):
            yield Table(child, document)


def _heading_level(style_name: str) -> int:
    match = re.search(r"(?:heading|标题)\s*([1-9])\b", style_name, re.IGNORECASE)
    if match:
        return int(match.group(1))
    return 0


def _is_list_paragraph(paragraph: Paragraph, style_name: str) -> bool:
    lowered = style_name.lower()
    if "list" in lowered or "列表" in style_name:
        return True
    p_pr = paragraph._p.pPr
    return p_pr is not None and p_pr.numPr is not None


def _node_type_for(level: int, max_level: int) -> str:
    if max_level >= 3:
        if level <= 1:
            return "unit"
        if level == 2:
            return "chapter"
        return "section"
    if max_level == 2:
        return "chapter" if level <= 1 else "section"
    return "chapter"


def _clean_title(title: str, fallback: str) -> tuple[str, bool]:
    cleaned = " ".join((title or "").split())
    if not cleaned:
        return fallback, False
    if len(cleaned) > MAX_TITLE_LENGTH:
        return cleaned[:MAX_TITLE_LENGTH], True
    return cleaned, False


def _read_blocks(document: DocxDocument) -> list[_BlockMeta]:
    blocks: list[_BlockMeta] = []
    paragraph_index = 0
    table_index = 0

    for item in _iter_block_items(document):
        if isinstance(item, Paragraph):
            style_name = item.style.name if item.style is not None else ""
            blocks.append(
                _BlockMeta(
                    kind="paragraph",
                    paragraph=item,
                    table=None,
                    paragraph_index=paragraph_index,
                    table_index=None,
                    style_name=style_name or "",
                    heading_level=_heading_level(style_name or ""),
                )
            )
            paragraph_index += 1
        else:
            blocks.append(
                _BlockMeta(
                    kind="table",
                    paragraph=None,
                    table=item,
                    paragraph_index=None,
                    table_index=table_index,
                    style_name="",
                    heading_level=0,
                )
            )
            table_index += 1
    return blocks


def _build_chapters(
    blocks: list[_BlockMeta],
) -> tuple[list[ParsedChapter], dict[int, int], list[str]]:
    warnings: list[str] = []
    headings: list[_Heading] = []
    stack: list[_Heading] = []
    sibling_counts: dict[int | None, int] = {}

    for block in blocks:
        if block.heading_level not in (1, 2, 3):
            continue
        title, truncated = _clean_title(
            block.paragraph.text if block.paragraph else "",
            f"未命名章节 {len(headings) + 1}",
        )
        if truncated:
            warnings.append(f"标题过长，已截断：{title[:24]}…")

        while stack and stack[-1].level >= block.heading_level:
            stack.pop()
        parent = stack[-1] if stack else None
        parent_key = parent.key if parent else None
        order_index = sibling_counts.get(parent_key, 0) + 1
        sibling_counts[parent_key] = order_index
        heading = _Heading(
            key=len(headings),
            level=block.heading_level,
            title=title,
            paragraph_index=block.paragraph_index or 0,
            style_name=block.style_name,
            parent_key=parent_key,
            order_index=order_index,
            original_order_index=len(headings) + 1,
        )
        headings.append(heading)
        stack.append(heading)

    if not headings:
        raise PdfParseError(
            "DOCX_NO_HEADINGS",
            "Word 未找到 Heading 1/2/3 标题，无法生成章节树",
        )

    max_level = max(heading.level for heading in headings)
    chapters: list[ParsedChapter] = []
    paragraph_to_chapter: dict[int, int] = {}
    for heading in headings:
        chapters.append(
            ParsedChapter(
                key=heading.key,
                parent_key=heading.parent_key,
                level=heading.level,
                node_type=_node_type_for(heading.level, max_level),
                title=heading.title,
                original_title=heading.title,
                page_start=None,
                page_end=None,
                page_label_start=None,
                page_label_end=None,
                order_index=heading.order_index,
                original_order_index=heading.original_order_index,
                source_locator={
                    "type": "docx_heading",
                    "paragraph_index": heading.paragraph_index,
                    "style": heading.style_name,
                    "level": heading.level,
                },
                confidence=1.0,
                source_kind="docx_heading",
            )
        )
        paragraph_to_chapter[heading.paragraph_index] = heading.key

    return chapters, paragraph_to_chapter, warnings


def _table_text(table: Table) -> list[tuple[int, int, str]]:
    cells: list[tuple[int, int, str]] = []
    for row_index, row in enumerate(table.rows):
        for cell_index, cell in enumerate(row.cells):
            text = (cell.text or "").strip()
            if text:
                cells.append((row_index, cell_index, text))
    return cells


def parse_docx(
    path: str | Path,
    *,
    should_pause: Callable[[], bool] | None = None,
) -> ParsedDocument:
    try:
        document = docx.Document(str(path))
    except Exception as exc:
        raise PdfParseError(
            "DOCX_OPEN_FAILED",
            "无法打开 Word .docx 文件，请确认文件未损坏",
        ) from exc

    blocks = _read_blocks(document)
    has_text = any(
        (block.paragraph.text.strip() if block.paragraph else "")
        or (block.table is not None and _table_text(block.table))
        for block in blocks
    )
    if not has_text:
        raise PdfParseError(
            "DOCX_NO_TEXT",
            "Word 文档中没有可提取的文字",
        )

    chapters, paragraph_to_chapter, warnings = _build_chapters(blocks)

    fragments: list[ParsedFragment] = []
    source_order = 0
    block_index = 0
    chapter_sequences: dict[int, int] = {}
    current_chapter_key: int | None = None
    ignored_heading_levels: set[int] = set()

    for block in blocks:
        if should_pause is not None and should_pause():
            raise ParsePaused()
        if block.kind == "paragraph" and block.paragraph is not None:
            paragraph = block.paragraph
            text = paragraph.text.strip()
            if not text:
                continue

            if block.heading_level >= 4:
                ignored_heading_levels.add(block.heading_level)

            if block.heading_level in (1, 2, 3):
                current_chapter_key = paragraph_to_chapter.get(
                    block.paragraph_index or 0
                )

            if block.heading_level in (1, 2, 3):
                block_type = "heading"
            elif _is_list_paragraph(paragraph, block.style_name):
                block_type = "list"
            else:
                block_type = "paragraph"

            source_order += 1
            seq_in_chapter: int | None = None
            if current_chapter_key is not None:
                chapter_sequences[current_chapter_key] = (
                    chapter_sequences.get(current_chapter_key, 0) + 1
                )
                seq_in_chapter = chapter_sequences[current_chapter_key]

            locator = {
                "kind": "paragraph",
                "paragraph_index": block.paragraph_index,
                "style": block.style_name,
            }
            fragments.append(
                ParsedFragment(
                    chapter_key=current_chapter_key,
                    source_order=source_order,
                    page_no=None,
                    page_label=None,
                    block_index=block_index,
                    seq_in_chapter=seq_in_chapter,
                    block_type=block_type,
                    text=text,
                    text_sha256=hashlib.sha256(text.encode("utf-8")).hexdigest(),
                    bbox=None,
                    source_locator=locator,
                    extractor="python-docx",
                )
            )
            block_index += 1
            continue

        if block.kind == "table" and block.table is not None:
            for row_index, cell_index, text in _table_text(block.table):
                source_order += 1
                seq_in_chapter = None
                if current_chapter_key is not None:
                    chapter_sequences[current_chapter_key] = (
                        chapter_sequences.get(current_chapter_key, 0) + 1
                    )
                    seq_in_chapter = chapter_sequences[current_chapter_key]

                locator = {
                    "kind": "table",
                    "table_index": block.table_index,
                    "row_index": row_index,
                    "cell_index": cell_index,
                }
                fragments.append(
                    ParsedFragment(
                        chapter_key=current_chapter_key,
                        source_order=source_order,
                        page_no=None,
                        page_label=None,
                        block_index=block_index,
                        seq_in_chapter=seq_in_chapter,
                        block_type="table",
                        text=text,
                        text_sha256=hashlib.sha256(text.encode("utf-8")).hexdigest(),
                        bbox=None,
                        source_locator=locator,
                        extractor="python-docx",
                    )
                )
                block_index += 1

    if ignored_heading_levels:
        levels = "、".join(str(level) for level in sorted(ignored_heading_levels))
        warnings.append(f"Heading {levels} 未生成章节，已作为正文保留")

    warnings.append("Word 不提供固定页码，页码字段为空；来源定位使用段落序号或表格单元格")

    return ParsedDocument(
        page_count=0,
        chapters=chapters,
        fragments=fragments,
        warnings=warnings,
        engine=f"python-docx {docx.__version__}",
    )
