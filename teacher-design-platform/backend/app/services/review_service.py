from __future__ import annotations

from collections import defaultdict
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.base import utcnow
from app.models.chapter import Chapter
from app.models.content_fragment import ContentFragment
from app.models.enums import ChapterReviewStatus, ChapterSourceKind, TextbookStatus
from app.models.textbook import Textbook
from app.schemas.review import (
    ChapterDetail,
    ChapterNodeIn,
    ChapterRead,
    FragmentRead,
    ReviewCompleteResult,
    ReviewData,
    TocSaveRequest,
)
from app.schemas.textbook import TextbookRead

MAX_TREE_DEPTH = 2


class ReviewError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 409) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def _textbook_or_404(db: Session, textbook_id: int) -> Textbook:
    textbook = db.get(Textbook, textbook_id)
    if textbook is None:
        raise ReviewError("TEXTBOOK_NOT_FOUND", "教材不存在", status_code=404)
    return textbook


def _ensure_reviewable(textbook: Textbook) -> None:
    if textbook.status not in {
        TextbookStatus.PENDING_REVIEW.value,
        TextbookStatus.COMPLETED.value,
    }:
        raise ReviewError(
            "REVIEW_NOT_AVAILABLE",
            "教材尚未解析完成，当前不能校对",
            status_code=409,
        )


def _ordered_chapters(db: Session, textbook_id: int) -> list[Chapter]:
    chapters = list(
        db.scalars(
            select(Chapter)
            .where(Chapter.textbook_id == textbook_id)
            .order_by(Chapter.order_index.asc(), Chapter.id.asc())
        )
    )
    by_parent: dict[int | None, list[Chapter]] = defaultdict(list)
    for chapter in chapters:
        by_parent[chapter.parent_id].append(chapter)
    for siblings in by_parent.values():
        siblings.sort(key=lambda item: (item.order_index, item.id))

    ordered: list[Chapter] = []
    visited: set[int] = set()

    def walk(parent_id: int | None) -> None:
        for chapter in by_parent.get(parent_id, []):
            if chapter.id in visited:
                continue
            visited.add(chapter.id)
            ordered.append(chapter)
            walk(chapter.id)

    walk(None)
    # 防御异常父子数据：未挂到根上的节点追加在末尾，避免页面空白。
    for chapter in chapters:
        if chapter.id not in visited:
            ordered.append(chapter)
    return ordered


def _review_data(db: Session, textbook: Textbook) -> ReviewData:
    chapters = _ordered_chapters(db, textbook.id)
    fragments = list(
        db.scalars(
            select(ContentFragment)
            .where(ContentFragment.textbook_id == textbook.id)
            .order_by(ContentFragment.source_order.asc())
        )
    )
    return ReviewData(
        textbook=TextbookRead.model_validate(textbook),
        chapters=[ChapterRead.model_validate(chapter) for chapter in chapters],
        fragments=[FragmentRead.model_validate(fragment) for fragment in fragments],
    )


def get_review_data(db: Session, textbook_id: int) -> ReviewData:
    textbook = _textbook_or_404(db, textbook_id)
    _ensure_reviewable(textbook)
    return _review_data(db, textbook)


def _validate_pages(node: ChapterNodeIn, page_count: int | None) -> None:
    if node.page_start is None and node.page_end is None:
        return
    if node.page_start is None or node.page_end is None:
        raise ReviewError(
            "INVALID_PAGE_RANGE",
            "章节页码必须同时填写起始页和结束页",
            status_code=422,
        )
    if page_count is None:
        raise ReviewError(
            "PAGE_NOT_SUPPORTED",
            "Word 没有固定页码，章节页码范围应留空",
            status_code=422,
        )
    if node.page_start < 1 or node.page_end < node.page_start:
        raise ReviewError(
            "INVALID_PAGE_RANGE",
            "章节起始页必须大于 0，且不能大于结束页",
            status_code=422,
        )
    if node.page_end > page_count:
        raise ReviewError(
            "INVALID_PAGE_RANGE",
            f"章节结束页不能超过教材总页数 {page_count}",
            status_code=422,
        )


def _validate_hierarchy(node: ChapterNodeIn, depth: int) -> None:
    if depth > MAX_TREE_DEPTH:
        raise ReviewError(
            "INVALID_CHAPTER_DEPTH",
            "章节层级最多为三级（单元/章/节）",
            status_code=422,
        )
    if node.node_type == "unit" and depth != 0:
        raise ReviewError(
            "INVALID_CHAPTER_HIERARCHY",
            "单元只能作为顶级节点",
            status_code=422,
        )
    if node.node_type == "chapter" and depth > 1:
        raise ReviewError(
            "INVALID_CHAPTER_HIERARCHY",
            "章最多只能位于单元下一级",
            status_code=422,
        )
    if node.node_type == "section" and depth > 2:
        raise ReviewError(
            "INVALID_CHAPTER_HIERARCHY",
            "节最多只能位于第三级",
            status_code=422,
        )


def _set_chapter_fields(
    chapter: Chapter,
    node: ChapterNodeIn,
    *,
    parent: Chapter | None,
    order_index: int,
) -> None:
    title = " ".join((node.title or "").split())
    if not title:
        raise ReviewError("EMPTY_CHAPTER_TITLE", "章节标题不能为空", status_code=422)

    pages_changed = (
        chapter.page_start != node.page_start or chapter.page_end != node.page_end
    )
    chapter.parent_id = parent.id if parent else None
    chapter.node_type = node.node_type
    chapter.title = title
    chapter.order_index = order_index
    chapter.page_start = node.page_start
    chapter.page_end = node.page_end
    if pages_changed:
        chapter.page_label_start = None
        chapter.page_label_end = None


def _reassign_pdf_fragments(
    db: Session,
    textbook: Textbook,
    ordered: list[tuple[Chapter, int]],
) -> None:
    if textbook.file_ext.lower() != "pdf":
        return

    ranged = [
        (chapter, depth)
        for chapter, depth in ordered
        if chapter.page_start is not None and chapter.page_end is not None
    ]
    fragments = list(
        db.scalars(
            select(ContentFragment)
            .where(ContentFragment.textbook_id == textbook.id)
            .order_by(ContentFragment.source_order.asc())
        )
    )
    sequences: dict[int, int] = {}
    for fragment in fragments:
        if fragment.page_no is None:
            continue
        candidates = [
            (chapter, depth)
            for chapter, depth in ranged
            if chapter.page_start <= fragment.page_no <= chapter.page_end
        ]
        best = None
        if candidates:
            best = max(
                candidates,
                key=lambda item: (
                    item[1],
                    -(item[0].page_end - item[0].page_start),
                ),
            )[0]
        fragment.chapter_id = best.id if best else None
        if best is None:
            fragment.seq_in_chapter = None
        else:
            sequences[best.id] = sequences.get(best.id, 0) + 1
            fragment.seq_in_chapter = sequences[best.id]


def save_toc(db: Session, textbook_id: int, payload: TocSaveRequest) -> ReviewData:
    textbook = _textbook_or_404(db, textbook_id)
    if textbook.status != TextbookStatus.PENDING_REVIEW.value:
        raise ReviewError(
            "REVIEW_NOT_EDITABLE",
            "只有待校对状态的教材可以修改目录",
            status_code=409,
        )
    if not payload.chapters:
        raise ReviewError("EMPTY_TOC", "目录至少需要一个章节", status_code=422)

    existing = list(
        db.scalars(select(Chapter).where(Chapter.textbook_id == textbook.id))
    )
    existing_by_id = {chapter.id: chapter for chapter in existing}
    used_existing_ids: set[int] = set()
    seen_ids: set[int] = set()
    ordered: list[tuple[Chapter, int]] = []

    def walk(nodes: Iterable[ChapterNodeIn], parent: Chapter | None, depth: int) -> None:
        for order_index, node in enumerate(nodes, start=1):
            _validate_hierarchy(node, depth)
            _validate_pages(node, textbook.page_count)

            if parent is not None and parent.node_type == "section":
                raise ReviewError(
                    "INVALID_CHAPTER_HIERARCHY",
                    "节下面不能再添加子章节",
                    status_code=422,
                )

            if node.id is not None:
                if node.id in seen_ids:
                    raise ReviewError(
                        "DUPLICATE_CHAPTER",
                        "同一个章节不能在目录中出现两次",
                        status_code=422,
                    )
                chapter = existing_by_id.get(node.id)
                if chapter is None:
                    raise ReviewError(
                        "CHAPTER_NOT_FOUND",
                        "待修改的章节不存在",
                        status_code=404,
                    )
                seen_ids.add(node.id)
                used_existing_ids.add(node.id)
                _set_chapter_fields(
                    chapter, node, parent=parent, order_index=order_index
                )
            else:
                chapter = Chapter(
                    textbook_id=textbook.id,
                    parent_id=parent.id if parent else None,
                    node_type=node.node_type,
                    title=" ".join((node.title or "").split()),
                    original_title=None,
                    order_index=order_index,
                    page_start=node.page_start,
                    page_end=node.page_end,
                    page_label_start=None,
                    page_label_end=None,
                    source_kind=ChapterSourceKind.MANUAL.value,
                    source_locator_json=None,
                    confidence=None,
                    review_status=ChapterReviewStatus.PENDING.value,
                    is_manual=True,
                )
                if not chapter.title:
                    raise ReviewError(
                        "EMPTY_CHAPTER_TITLE",
                        "章节标题不能为空",
                        status_code=422,
                    )
                db.add(chapter)
                db.flush()

            ordered.append((chapter, depth))
            walk(node.children, chapter, depth + 1)

    walk(payload.chapters, None, 0)

    missing = set(existing_by_id) - used_existing_ids
    if missing:
        raise ReviewError(
            "CHAPTER_DELETE_NOT_SUPPORTED",
            "当前版本不支持删除已有章节，请保留原章节后再保存",
            status_code=422,
        )

    db.flush()
    _reassign_pdf_fragments(db, textbook, ordered)
    db.commit()
    db.refresh(textbook)
    return _review_data(db, textbook)


def complete_review(
    db: Session, textbook_id: int
) -> ReviewCompleteResult:
    textbook = _textbook_or_404(db, textbook_id)
    if textbook.status == TextbookStatus.COMPLETED.value:
        raise ReviewError(
            "REVIEW_ALREADY_COMPLETED",
            "教材已经完成校对",
            status_code=409,
        )
    if textbook.status != TextbookStatus.PENDING_REVIEW.value:
        raise ReviewError(
            "REVIEW_NOT_AVAILABLE",
            "只有待校对教材可以标记完成",
            status_code=409,
        )

    chapters = list(
        db.scalars(select(Chapter).where(Chapter.textbook_id == textbook.id))
    )
    if not chapters:
        raise ReviewError("EMPTY_TOC", "目录为空，不能完成校对", status_code=422)
    if any(not chapter.title.strip() for chapter in chapters):
        raise ReviewError(
            "EMPTY_CHAPTER_TITLE",
            "存在空标题章节，不能完成校对",
            status_code=422,
        )

    for chapter in chapters:
        chapter.review_status = ChapterReviewStatus.CONFIRMED.value
    textbook.status = TextbookStatus.COMPLETED.value
    textbook.reviewed_at = utcnow()
    db.commit()
    db.refresh(textbook)
    return ReviewCompleteResult(
        textbook=TextbookRead.model_validate(textbook),
        chapter_count=len(chapters),
    )


def _chapter_breadcrumb(
    chapter: Chapter, by_id: dict[int, Chapter]
) -> list[ChapterRead]:
    chain: list[Chapter] = []
    current: Chapter | None = chapter
    seen: set[int] = set()
    while current is not None and current.id not in seen:
        seen.add(current.id)
        chain.append(current)
        current = by_id.get(current.parent_id) if current.parent_id else None
    chain.reverse()
    return [ChapterRead.model_validate(item) for item in chain]


def get_chapter_detail(
    db: Session, textbook_id: int, chapter_id: int
) -> ChapterDetail:
    textbook = _textbook_or_404(db, textbook_id)
    if textbook.status != TextbookStatus.COMPLETED.value:
        raise ReviewError(
            "REVIEW_NOT_COMPLETED",
            "教材完成校对后才能查看章节详情",
            status_code=409,
        )
    chapter = db.get(Chapter, chapter_id)
    if chapter is None or chapter.textbook_id != textbook.id:
        raise ReviewError("CHAPTER_NOT_FOUND", "章节不存在", status_code=404)

    ordered = _ordered_chapters(db, textbook.id)
    index = next(
        (position for position, item in enumerate(ordered) if item.id == chapter.id),
        None,
    )
    previous = ordered[index - 1] if index is not None and index > 0 else None
    next_chapter = (
        ordered[index + 1]
        if index is not None and index + 1 < len(ordered)
        else None
    )
    by_id = {item.id: item for item in ordered}
    fragments = list(
        db.scalars(
            select(ContentFragment)
            .where(
                ContentFragment.textbook_id == textbook.id,
                ContentFragment.chapter_id == chapter.id,
            )
            .order_by(ContentFragment.source_order.asc())
        )
    )
    return ChapterDetail(
        textbook=TextbookRead.model_validate(textbook),
        chapter=ChapterRead.model_validate(chapter),
        breadcrumb=_chapter_breadcrumb(chapter, by_id),
        fragments=[FragmentRead.model_validate(fragment) for fragment in fragments],
        previous=ChapterRead.model_validate(previous) if previous else None,
        next=ChapterRead.model_validate(next_chapter) if next_chapter else None,
    )
