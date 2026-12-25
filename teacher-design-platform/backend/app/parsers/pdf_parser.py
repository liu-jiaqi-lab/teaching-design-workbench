from __future__ import annotations

import hashlib
import re
from collections.abc import Callable
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import pymupdf

from app.parsers.base import (
    ParsePaused,
    ParsedChapter,
    ParsedDocument,
    ParsedFragment,
    PdfParseError,
)

MIN_TOTAL_TEXT_CHARS = 30
MIN_PAGE_TEXT_CHARS = 10
MIN_TEXT_PAGE_RATIO = 0.2
MIN_TOTAL_FOR_MIXED_PDF = 200
MAX_TITLE_LENGTH = 300


@dataclass
class _TextBlock:
    block_index: int
    text: str
    bbox: list[float]
    block_type: str


@dataclass
class _PageContent:
    page_no: int
    page_label: str | None
    blocks: list[_TextBlock]
    char_count: int
    image_count: int
    ocr_used: bool = False


@lru_cache(maxsize=1)
def _ocr_engine():
    from rapidocr import RapidOCR

    return RapidOCR()


@dataclass
class _OutlineEntry:
    key: int
    level: int
    title: str
    page_no: int
    parent_key: int | None = None
    order_index: int = 1


def _page_label(document: pymupdf.Document, page_no: int) -> str | None:
    try:
        label = document.load_page(page_no - 1).get_label()
    except Exception:
        return None
    label = (label or "").strip()
    return label or None


def _heading_level_for_line(text: str) -> int:
    cleaned = re.sub(r"\s+", "", text or "")
    if not cleaned or len(cleaned) > 80:
        return 0
    if re.match(r"^第?[一二三四五六七八九十百零〇0-9]+单元", cleaned):
        return 1
    if re.match(r"^第?[一二三四五六七八九十百零〇0-9]+章", cleaned):
        return 2
    if re.match(r"^第?[一二三四五六七八九十百零〇0-9]+节", cleaned):
        return 3
    numeric = re.match(
        r"^(\d+(?:\.\d+)+)(?=$|\s|[\u4e00-\u9fff])", cleaned
    )
    if numeric:
        depth = numeric.group(1).count(".") + 1
        return 3 if depth == 2 else 4
    if re.match(r"^[一二三四五六七八九十]+、", cleaned):
        return 3
    return 0


def _ocr_page_blocks(page: pymupdf.Page, start_index: int) -> list[_TextBlock]:
    pixmap = page.get_pixmap(dpi=200, alpha=False)
    result = _ocr_engine()(pixmap.tobytes("png"))
    txts = getattr(result, "txts", None)
    boxes = getattr(result, "boxes", None)
    if txts is None:
        txts = ()
    if boxes is None:
        boxes = ()
    if len(txts) == 0:
        return []

    scale_y = float(page.rect.height) / max(float(pixmap.height), 1.0)
    page_height = float(page.rect.height)
    blocks: list[_TextBlock] = []
    for offset, (text, box) in enumerate(zip(txts, boxes)):
        cleaned = " ".join(str(text or "").split())
        if not cleaned:
            continue
        try:
            xs = [float(point[0]) for point in box]
            ys = [float(point[1]) for point in box]
            bbox = [round(min(xs), 2), round(min(ys) * scale_y, 2), round(max(xs), 2), round(max(ys) * scale_y, 2)]
        except (TypeError, ValueError, IndexError):
            bbox = [0.0, 0.0, 0.0, 0.0]

        if bbox[3] <= page_height * 0.06:
            kind = "header"
        elif bbox[1] >= page_height * 0.94:
            kind = "footer"
        elif _heading_level_for_line(cleaned):
            kind = "heading"
        else:
            kind = "paragraph"
        blocks.append(
            _TextBlock(
                block_index=start_index + offset,
                text=cleaned,
                bbox=bbox,
                block_type=kind,
            )
        )
    return blocks


def _extract_page_content(
    document: pymupdf.Document,
    page_no: int,
    enable_ocr: bool = True,
) -> _PageContent:
    page = document.load_page(page_no - 1)
    page_height = float(page.rect.height)
    data = page.get_text("dict", sort=True)
    blocks: list[_TextBlock] = []
    image_count = 0

    for block_index, raw_block in enumerate(data.get("blocks", [])):
        block_type = raw_block.get("type")
        if block_type == 1:
            image_count += 1
            continue
        if block_type != 0:
            continue

        lines: list[str] = []
        max_font_size = 0.0
        for line in raw_block.get("lines", []):
            line_text = "".join(
                str(span.get("text", "")) for span in line.get("spans", [])
            ).strip()
            if line_text:
                lines.append(line_text)
            for span in line.get("spans", []):
                try:
                    max_font_size = max(max_font_size, float(span.get("size", 0)))
                except (TypeError, ValueError):
                    continue

        text = "\n".join(lines).strip()
        if not text:
            continue

        bbox_raw = raw_block.get("bbox") or [0, 0, 0, 0]
        try:
            bbox = [round(float(value), 2) for value in bbox_raw[:4]]
        except (TypeError, ValueError):
            bbox = [0.0, 0.0, 0.0, 0.0]

        if bbox[3] <= page_height * 0.06:
            kind = "header"
        elif bbox[1] >= page_height * 0.94:
            kind = "footer"
        elif max_font_size >= 15 and len(text) <= 120:
            kind = "heading"
        else:
            kind = "paragraph"

        blocks.append(
            _TextBlock(
                block_index=block_index,
                text=text,
                bbox=bbox,
                block_type=kind,
            )
        )

    char_count = sum(len(re.sub(r"\s+", "", block.text)) for block in blocks)
    ocr_used = False
    if enable_ocr and char_count < MIN_PAGE_TEXT_CHARS:
        ocr_blocks = _ocr_page_blocks(page, len(data.get("blocks", [])))
        if ocr_blocks:
            blocks.extend(ocr_blocks)
            char_count = sum(
                len(re.sub(r"\s+", "", block.text)) for block in blocks
            )
            ocr_used = True

    return _PageContent(
        page_no=page_no,
        page_label=_page_label(document, page_no),
        blocks=blocks,
        char_count=char_count,
        image_count=image_count,
        ocr_used=ocr_used,
    )


def _ensure_extractable_text(pages: list[_PageContent]) -> None:
    page_count = len(pages)
    if page_count == 0:
        raise PdfParseError("PDF_EMPTY", "PDF 没有可用页面", page_count=0)

    total_chars = sum(page.char_count for page in pages)
    text_pages = sum(1 for page in pages if page.char_count >= MIN_PAGE_TEXT_CHARS)
    image_count = sum(page.image_count for page in pages)
    ocr_used = any(page.ocr_used for page in pages)

    if total_chars == 0:
        if ocr_used:
            raise PdfParseError(
                "OCR_NO_TEXT",
                "扫描版 PDF 已尝试 OCR，但未识别到文字，请检查扫描清晰度",
                page_count=page_count,
            )
        if image_count > 0:
            raise PdfParseError(
                "SCANNED_PDF",
                "疑似扫描版 PDF，OCR 未能识别到文字",
                page_count=page_count,
            )
        raise PdfParseError(
            "PDF_NO_TEXT",
            "PDF 中未提取到文字，请确认文件是否为空或已损坏",
            page_count=page_count,
        )

    if total_chars < MIN_TOTAL_TEXT_CHARS:
        code = "OCR_NO_TEXT" if ocr_used else "PDF_NO_TEXT"
        raise PdfParseError(
            code,
            "PDF 中可提取的文字过少，无法作为教材解析",
            page_count=page_count,
        )

    if (
        page_count > 1
        and total_chars < MIN_TOTAL_FOR_MIXED_PDF
        and text_pages / page_count < MIN_TEXT_PAGE_RATIO
    ):
        raise PdfParseError(
            "SCANNED_PDF",
            "PDF 大部分页面没有可提取文字，疑似扫描版，当前版本暂不支持 OCR",
            page_count=page_count,
        )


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


def _clean_outline_title(title: object, fallback: str) -> tuple[str, bool]:
    cleaned = " ".join(str(title or "").split())
    if not cleaned:
        return fallback, False
    if len(cleaned) > MAX_TITLE_LENGTH:
        return cleaned[:MAX_TITLE_LENGTH], True
    return cleaned, False


def _chinese_number_to_int(value: str) -> int:
    digits = {
        "零": 0,
        "〇": 0,
        "一": 1,
        "二": 2,
        "三": 3,
        "四": 4,
        "五": 5,
        "六": 6,
        "七": 7,
        "八": 8,
        "九": 9,
    }
    if value.isdigit():
        return int(value)
    if value == "十":
        return 10
    if "十" in value:
        tens, _, ones = value.partition("十")
        return (digits.get(tens, 1) * 10) + digits.get(ones, 0)
    return digits.get(value, 0)


def _is_bare_heading(text: str) -> bool:
    cleaned = re.sub(r"\s+", "", text or "")
    return bool(
        re.match(r"^第?[一二三四五六七八九十百零〇0-9]+[单元章节]$", cleaned)
        or re.match(r"^\d+(?:\.\d+)+$", cleaned)
    )


def _is_toc_page(page: _PageContent, in_toc: bool) -> tuple[bool, bool]:
    texts = [block.text.strip() for block in page.blocks]
    if any(re.sub(r"\s+", "", text) == "目录" for text in texts[:4]):
        return True, True
    heading_count = sum(
        1
        for block in page.blocks
        if block.block_type == "heading" or _heading_level_for_line(block.text)
    )
    numeric_count = sum(1 for text in texts if text.isdigit())
    average_length = sum(len(text) for text in texts) / max(len(texts), 1)
    if in_toc and heading_count >= 2 and numeric_count >= 2 and average_length < 36:
        return True, True
    return False, False


def _strip_repeated_page_suffix(title: str) -> str:
    # OCR 常把页眉页码粘在标题末尾，如“1.1 数据、信息与知识3”或“2.1 ... 45”
    matched = re.search(r"^(.*?[\u4e00-\u9fff])\s*\d{1,3}$", title)
    if matched:
        return matched.group(1).strip()
    return title


def _detect_outline_entries(pages: list[_PageContent]) -> list[_OutlineEntry]:
    """从正文标题识别章节，不信任按页生成的无效书签。

    先找“第N章/第N单元”，再只接受章号前缀一致的“1.1 / 1.1.1”标题，
    过滤表格数字和页眉中重复出现的标题。
    """
    in_toc = False
    records: list[tuple[int, int, str]] = []
    order = 0
    for page in pages:
        is_toc, in_toc = _is_toc_page(page, in_toc)
        if is_toc:
            continue
        for block in page.blocks:
            if block.block_type in {"header", "footer"}:
                continue
            for line in block.text.splitlines():
                text = line.strip()
                if text:
                    records.append((page.page_no, order, text))
                    order += 1

    def combine_title(index: int, first: str) -> str:
        title = first
        if _is_bare_heading(title) and index + 1 < len(records):
            following = records[index + 1][2].strip()
            if (
                following
                and len(following) <= 48
                and re.search(r"[\u4e00-\u9fff]", following)
                and not re.match(r"^\d+(?:\.\d+)+", following)
            ):
                title = f"{title} {following}"
        return _strip_repeated_page_suffix(" ".join(title.split()).strip())

    entries: list[_OutlineEntry] = []
    seen: set[str] = set()
    chapter_records: list[tuple[int, int, int]] = []
    chapter_pattern = re.compile(
        r"^第?([0-9一二三四五六七八九十百零〇]+)(章|单元)(.*)$"
    )

    for index, (page_no, _order, text) in enumerate(records):
        match = chapter_pattern.match(re.sub(r"\s+", "", text))
        if not match:
            continue
        level = 2 if match.group(2) == "章" else 1
        title = combine_title(index, text)
        if not title or not re.search(r"[\u4e00-\u9fff]", title):
            continue
        normalized = re.sub(r"\s+", "", title)
        if normalized in seen:
            continue
        seen.add(normalized)
        chapter_records.append(
            (page_no, index, _chinese_number_to_int(match.group(1)))
        )
        entries.append(
            _OutlineEntry(
                key=len(entries),
                level=level,
                title=title,
                page_no=page_no,
            )
        )

    if not chapter_records:
        return entries

    records_with_chapter: list[tuple[int, int, str, int]] = []
    chapter_index = 0
    current_chapter = chapter_records[0][2]
    for page_no, order_no, text in records:
        while (
            chapter_index + 1 < len(chapter_records)
            and chapter_records[chapter_index + 1][0] <= page_no
        ):
            chapter_index += 1
            current_chapter = chapter_records[chapter_index][2]
        records_with_chapter.append((page_no, order_no, text, current_chapter))

    for index, (page_no, _order, text, chapter_no) in enumerate(records_with_chapter):
        numeric = re.match(
            r"^(\d+(?:\.\d+)+)(?=$|\s|[\u4e00-\u9fff])", text
        )
        if not numeric:
            continue
        prefix = numeric.group(1)
        if int(prefix.split(".")[0]) != chapter_no:
            continue

        bare = bool(re.match(r"^\d+(?:\.\d+)+$", text.strip()))
        title = combine_title(index, text)
        if bare:
            if title == text.strip():
                continue
            # 裸编号必须已经在 combine_title 中拼到中文标题
            if not re.search(r"[\u4e00-\u9fff]", title[len(prefix) :]):
                continue

        title = _strip_repeated_page_suffix(title)
        after = title[len(prefix) :].strip(" :：-—")
        if not after or not re.search(r"[\u4e00-\u9fff]", after):
            continue
        if after.startswith((")", "）", "。", "，", ",")):
            continue
        if re.search(r"[。，；！？]", after):
            continue
        if len(after) > 60:
            continue
        depth = prefix.count(".") + 1
        level = 3 if depth == 2 else 4
        normalized = re.sub(r"\s+", "", title)
        if normalized in seen:
            continue
        seen.add(normalized)
        entries.append(
            _OutlineEntry(
                key=len(entries),
                level=level,
                title=title,
                page_no=page_no,
            )
        )

    return entries


def _heading_node_type(entry: _OutlineEntry) -> str:
    if entry.level <= 1:
        return "unit"
    if entry.level == 2:
        return "chapter"
    return "section"


def _build_chapters_from_entries(
    document: pymupdf.Document | None,
    pages: list[_PageContent],
    entries: list[_OutlineEntry],
    source_kind: str,
) -> list[ParsedChapter]:
    stack: list[_OutlineEntry] = []
    sibling_counts: dict[int | None, int] = {}
    for entry in entries:
        while stack and stack[-1].level >= entry.level:
            stack.pop()
        parent = stack[-1] if stack else None
        entry.parent_key = parent.key if parent else None
        entry.order_index = sibling_counts.get(entry.parent_key, 0) + 1
        sibling_counts[entry.parent_key] = entry.order_index
        stack.append(entry)

    max_level = max(entry.level for entry in entries)
    chapters: list[ParsedChapter] = []
    for index, entry in enumerate(entries):
        page_end = len(pages)
        for later in entries[index + 1 :]:
            if later.level <= entry.level:
                page_end = max(entry.page_no, later.page_no - 1)
                break
        if page_end < entry.page_no:
            page_end = entry.page_no

        chapters.append(
            ParsedChapter(
                key=entry.key,
                parent_key=entry.parent_key,
                level=entry.level,
                node_type=(
                    _heading_node_type(entry)
                    if source_kind == "pdf_heading"
                    else _node_type_for(entry.level, max_level)
                ),
                title=entry.title,
                original_title=entry.title,
                page_start=entry.page_no,
                page_end=page_end,
                page_label_start=(
                    _page_label(document, entry.page_no) if document else None
                ),
                page_label_end=(
                    _page_label(document, page_end) if document else None
                ),
                order_index=entry.order_index,
                original_order_index=index + 1,
                source_locator={
                    "type": source_kind,
                    "outline_index": index,
                    "level": entry.level,
                    "page_no": entry.page_no,
                },
                confidence=1.0,
                source_kind=source_kind,
            )
        )
    return chapters


def _read_outline(
    document: pymupdf.Document, pages: list[_PageContent]
) -> tuple[list[_OutlineEntry], list[str], str]:
    warnings: list[str] = []
    source_kind = "pdf_outline"
    try:
        raw_toc = document.get_toc(simple=False)
    except Exception:
        raw_toc = []

    entries: list[_OutlineEntry] = []
    for index, item in enumerate(raw_toc or []):
        if len(item) < 3:
            warnings.append(f"已跳过无法识别的书签条目 {index + 1}")
            continue
        try:
            level = int(item[0])
            page_no = int(item[2])
        except (TypeError, ValueError):
            warnings.append(f"已跳过页码或层级无效的书签条目 {index + 1}")
            continue
        if level < 1 or page_no < 1 or page_no > len(pages):
            warnings.append(f"已跳过页码越界的书签条目 {index + 1}")
            continue

        title, truncated = _clean_outline_title(
            item[1], f"未命名章节 {len(entries) + 1}"
        )
        if truncated:
            warnings.append(f"书签标题过长，已截断：{title[:24]}…")

        entries.append(
            _OutlineEntry(
                key=len(entries),
                level=level,
                title=title,
                page_no=page_no,
            )
        )

    page_like = [
        entry
        for entry in entries
        if re.search(r"(?:_pdf|_p)[-_]?p?\d{3,}$", entry.title, re.IGNORECASE)
    ]
    if entries and len(page_like) / len(entries) >= 0.8:
        warnings.append("检测到按页生成的无效书签，已忽略并改用正文标题识别")
        entries = []

    if not entries:
        entries = _detect_outline_entries(pages)
        source_kind = "pdf_heading"
        if entries:
            entries.sort(key=lambda entry: (entry.page_no, entry.level))
            for key, entry in enumerate(entries):
                entry.key = key
            warnings.append(
                "未找到有效书签目录，已根据“单元/章/节”标题自动识别章节树"
            )
        else:
            raise PdfParseError(
                "PDF_NO_OUTLINE",
                "PDF 未找到书签目录，也未能从正文识别出章节标题",
                page_count=document.page_count,
            )

    chapters = _build_chapters_from_entries(
        document, pages, entries, source_kind
    )
    return chapters, warnings, source_kind


def _chapter_depths(chapters: list[ParsedChapter]) -> dict[int, int]:
    depths: dict[int, int] = {}
    for chapter in chapters:
        if chapter.parent_key is None:
            depths[chapter.key] = 0
        else:
            depths[chapter.key] = depths.get(chapter.parent_key, 0) + 1
    return depths


def _find_chapter_key(
    page_no: int, chapters: list[ParsedChapter], depths: dict[int, int]
) -> int | None:
    candidates = [
        chapter
        for chapter in chapters
        if chapter.page_start <= page_no <= chapter.page_end
    ]
    if not candidates:
        return None
    return max(
        candidates,
        key=lambda chapter: (
            depths.get(chapter.key, 0),
            -(chapter.page_end - chapter.page_start),
        ),
    ).key


def _build_fragments(
    pages: list[_PageContent],
    chapters: list[ParsedChapter],
) -> tuple[list[ParsedFragment], list[str]]:
    depths = _chapter_depths(chapters)
    fragments: list[ParsedFragment] = []
    warnings: list[str] = []
    source_order = 0
    chapter_sequences: dict[int, int] = {}
    unassigned_pages: set[int] = set()
    empty_pages: list[int] = []

    for page in pages:
        if not page.blocks:
            empty_pages.append(page.page_no)
            continue

        chapter_key = _find_chapter_key(page.page_no, chapters, depths)
        for block in page.blocks:
            source_order += 1
            seq_in_chapter: int | None = None
            if chapter_key is not None:
                chapter_sequences[chapter_key] = chapter_sequences.get(chapter_key, 0) + 1
                seq_in_chapter = chapter_sequences[chapter_key]
            else:
                unassigned_pages.add(page.page_no)

            text_hash = hashlib.sha256(block.text.encode("utf-8")).hexdigest()
            locator = {
                "page_no": page.page_no,
                "page_label": page.page_label,
                "block_index": block.block_index,
                "bbox": block.bbox,
            }
            fragments.append(
                ParsedFragment(
                    chapter_key=chapter_key,
                    source_order=source_order,
                    page_no=page.page_no,
                    page_label=page.page_label,
                    block_index=block.block_index,
                    seq_in_chapter=seq_in_chapter,
                    block_type=block.block_type,
                    text=block.text,
                    text_sha256=text_hash,
                    bbox=block.bbox,
                    source_locator=locator,
                )
            )

    if unassigned_pages:
        warnings.append(
            f"有 {len(unassigned_pages)} 页原文未匹配到章节，已保留为未归属片段"
        )
    if empty_pages:
        preview = "、".join(str(page) for page in empty_pages[:8])
        suffix = "…" if len(empty_pages) > 8 else ""
        warnings.append(f"有 {len(empty_pages)} 页未提取到文字：{preview}{suffix}")

    return fragments, warnings


def parse_pdf(
    path: str | Path,
    *,
    enable_ocr: bool = True,
    should_pause: Callable[[], bool] | None = None,
    on_progress: Callable[[int, int], None] | None = None,
) -> ParsedDocument:
    try:
        document = pymupdf.open(str(path))
    except Exception as exc:
        raise PdfParseError(
            "PDF_OPEN_FAILED",
            "无法打开 PDF 文件，请确认文件未损坏",
        ) from exc

    try:
        if document.needs_pass:
            raise PdfParseError(
                "PDF_ENCRYPTED",
                "PDF 已加密，请先解除密码后重新上传",
                page_count=document.page_count,
            )
        if not document.is_pdf:
            raise PdfParseError("PDF_OPEN_FAILED", "文件不是有效的 PDF")
        if document.page_count == 0:
            raise PdfParseError("PDF_EMPTY", "PDF 没有可用页面", page_count=0)

        pages: list[_PageContent] = []
        for page_no in range(1, document.page_count + 1):
            if should_pause is not None and should_pause():
                raise ParsePaused()
            pages.append(
                _extract_page_content(document, page_no, enable_ocr=enable_ocr)
            )
            if on_progress is not None:
                on_progress(page_no, document.page_count)
        _ensure_extractable_text(pages)

        chapters, warnings, _source_kind = _read_outline(document, pages)
        fragments, fragment_warnings = _build_fragments(pages, chapters)
        warnings.extend(fragment_warnings)
        warnings.extend(
            f"书签层级 {chapter.level} 超出三级，已按节处理"
            for chapter in chapters
            if chapter.level > 3
        )
        ocr_pages = sum(1 for page in pages if page.ocr_used)
        if ocr_pages:
            warnings.append(f"已对 {ocr_pages} 页使用本地 OCR 识别")

        engine = f"pymupdf {pymupdf.VersionBind}"
        if ocr_pages:
            engine += " + rapidocr"
        return ParsedDocument(
            page_count=document.page_count,
            chapters=chapters,
            fragments=fragments,
            warnings=warnings,
            engine=engine,
        )
    except ParsePaused:
        raise
    except PdfParseError:
        raise
    except Exception as exc:
        raise PdfParseError(
            "PDF_PARSE_FAILED",
            f"解析 PDF 时发生错误：{exc}",
            page_count=document.page_count,
        ) from exc
    finally:
        document.close()
