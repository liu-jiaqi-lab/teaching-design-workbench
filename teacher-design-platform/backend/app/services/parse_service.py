from __future__ import annotations

import json
import logging
import threading
from pathlib import Path

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.base import utcnow
from app.models.chapter import Chapter
from app.models.content_fragment import ContentFragment
from app.models.enums import (
    ChapterReviewStatus,
    TaskStatus,
    TaskType,
    TextbookStatus,
)
from app.models.production_task import ProductionTask
from app.models.textbook import Textbook
from app.parsers import (
    ParsePaused,
    ParsedDocument,
    PdfParseError,
    parse_docx,
    parse_pdf,
)

logger = logging.getLogger(__name__)


def _fail_task(
    db: Session,
    task_id: int,
    code: str,
    message: str,
    page_count: int | None = None,
) -> None:
    db.rollback()
    task = db.get(ProductionTask, task_id)
    if task is None:
        return

    task.status = TaskStatus.FAILED.value
    task.progress = 100
    task.error_code = code
    task.error_message = message
    task.finished_at = utcnow()

    if task.textbook_id is not None:
        textbook = db.get(Textbook, task.textbook_id)
        if textbook is not None:
            textbook.status = TextbookStatus.FAILED.value
            textbook.parse_error_code = code
            textbook.parse_error_message = message
            if page_count is not None:
                textbook.page_count = page_count
    db.commit()
    logger.warning("parse task %s failed: %s %s", task_id, code, message)


def _persist_parsed_document(
    db: Session,
    textbook: Textbook,
    task: ProductionTask,
    parsed: ParsedDocument,
) -> None:
    # 全量替换解析产物，和状态更新在同一个事务中提交。
    db.execute(
        delete(ContentFragment).where(ContentFragment.textbook_id == textbook.id)
    )
    db.execute(delete(Chapter).where(Chapter.textbook_id == textbook.id))

    chapter_models: dict[int, Chapter] = {}
    for parsed_chapter in sorted(
        parsed.chapters, key=lambda chapter: chapter.original_order_index
    ):
        parent = chapter_models.get(parsed_chapter.parent_key)
        chapter = Chapter(
            textbook_id=textbook.id,
            parent_id=parent.id if parent else None,
            node_type=parsed_chapter.node_type,
            title=parsed_chapter.title,
            original_title=parsed_chapter.original_title,
            order_index=parsed_chapter.order_index,
            original_order_index=parsed_chapter.original_order_index,
            page_start=parsed_chapter.page_start,
            page_end=parsed_chapter.page_end,
            page_label_start=parsed_chapter.page_label_start,
            page_label_end=parsed_chapter.page_label_end,
            source_kind=parsed_chapter.source_kind,
            source_locator_json=json.dumps(
                parsed_chapter.source_locator, ensure_ascii=False
            ),
            confidence=parsed_chapter.confidence,
            review_status=ChapterReviewStatus.CONFIRMED.value,
            is_manual=False,
        )
        db.add(chapter)
        db.flush()
        chapter_models[parsed_chapter.key] = chapter

    for parsed_fragment in parsed.fragments:
        chapter = chapter_models.get(parsed_fragment.chapter_key)
        fragment = ContentFragment(
            textbook_id=textbook.id,
            chapter_id=chapter.id if chapter else None,
            source_order=parsed_fragment.source_order,
            page_no=parsed_fragment.page_no,
            page_label=parsed_fragment.page_label,
            block_index=parsed_fragment.block_index,
            seq_in_chapter=parsed_fragment.seq_in_chapter,
            block_type=parsed_fragment.block_type,
            text=parsed_fragment.text,
            text_sha256=parsed_fragment.text_sha256,
            bbox_json=(
                json.dumps(parsed_fragment.bbox, ensure_ascii=False)
                if parsed_fragment.bbox is not None
                else None
            ),
            source_locator_json=json.dumps(
                parsed_fragment.source_locator, ensure_ascii=False
            ),
            extractor=parsed_fragment.extractor,
        )
        db.add(fragment)

    unassigned_count = sum(
        1 for fragment in parsed.fragments if fragment.chapter_key is None
    )
    textbook.page_count = parsed.page_count if parsed.page_count > 0 else None
    textbook.status = TextbookStatus.COMPLETED.value
    textbook.parse_engine = parsed.engine
    textbook.parse_error_code = None
    textbook.parse_error_message = None
    textbook.parsed_at = utcnow()
    textbook.reviewed_at = textbook.parsed_at

    task.status = TaskStatus.SUCCEEDED.value
    task.progress = 100
    task.error_code = None
    task.error_message = None
    task.finished_at = utcnow()
    task.result_json = json.dumps(
        {
            "page_count": parsed.page_count if parsed.page_count > 0 else None,
            "chapter_count": len(parsed.chapters),
            "fragment_count": len(parsed.fragments),
            "unassigned_fragment_count": unassigned_count,
            "warnings": parsed.warnings,
        },
        ensure_ascii=False,
    )
    db.commit()


def run_parse_task(task_id: int) -> None:
    """执行一条 parse_textbook 任务。任务、教材状态和解析产物按事务落库。"""
    db = SessionLocal()
    try:
        task = db.get(ProductionTask, task_id)
        if task is None or task.status != TaskStatus.QUEUED.value:
            return

        if task.textbook_id is None:
            task.status = TaskStatus.FAILED.value
            task.progress = 100
            task.error_code = "TEXTBOOK_NOT_FOUND"
            task.error_message = "解析任务没有关联教材"
            task.finished_at = utcnow()
            db.commit()
            return

        textbook = db.get(Textbook, task.textbook_id)
        if textbook is None:
            task.status = TaskStatus.FAILED.value
            task.progress = 100
            task.error_code = "TEXTBOOK_NOT_FOUND"
            task.error_message = "解析任务关联的教材不存在"
            task.finished_at = utcnow()
            db.commit()
            return
        if textbook.parse_paused:
            return

        claimed = db.execute(
            update(ProductionTask)
            .where(
                ProductionTask.id == task.id,
                ProductionTask.status == TaskStatus.QUEUED.value,
            )
            .values(
                status=TaskStatus.RUNNING.value,
                progress=5,
                attempts=ProductionTask.attempts + 1,
                started_at=utcnow(),
                error_code=None,
                error_message=None,
            )
        ).rowcount
        if not claimed:
            db.rollback()
            return

        textbook.status = TextbookStatus.PARSING.value
        textbook.parse_error_code = None
        textbook.parse_error_message = None
        db.commit()

        def is_paused() -> bool:
            try:
                db.refresh(textbook)
            except Exception:
                return True
            return bool(textbook.parse_paused)

        def report_progress(done: int, total: int) -> None:
            if total <= 0:
                return
            task.progress = min(95, 5 + int(done * 90 / total))
            db.commit()

        try:
            source_path = settings.data_dir / Path(textbook.stored_rel_path)
            if not source_path.is_file():
                raise PdfParseError(
                    "SOURCE_FILE_MISSING",
                    "找不到教材原始文件，请重新上传",
                    page_count=textbook.page_count,
                )

            extension = textbook.file_ext.lower()
            if extension == "pdf":
                parsed = parse_pdf(
                    source_path,
                    enable_ocr=True,
                    should_pause=is_paused,
                    on_progress=report_progress,
                )
            elif extension == "docx":
                parsed = parse_docx(source_path, should_pause=is_paused)
            else:
                raise PdfParseError(
                    "UNSUPPORTED_SOURCE_FORMAT",
                    "当前只支持 PDF 和 Word .docx 解析",
                    page_count=textbook.page_count,
                )
            if is_paused():
                raise ParsePaused()
            _persist_parsed_document(db, textbook, task, parsed)
        except ParsePaused:
            db.rollback()
            task = db.get(ProductionTask, task_id)
            if task is not None:
                task.status = TaskStatus.QUEUED.value
                task.error_code = None
                task.error_message = None
                db.commit()
        except PdfParseError as exc:
            _fail_task(
                db,
                task.id,
                exc.code,
                exc.message,
                page_count=exc.page_count,
            )
        except Exception:
            logger.exception("unexpected error while parsing task %s", task.id)
            _fail_task(
                db,
                task.id,
                "PARSE_INTERNAL_ERROR",
                "解析过程中发生内部错误，请重试",
            )
    finally:
        db.close()


def recover_interrupted_tasks() -> None:
    """服务重启后把已中断的 running 任务标记为失败，等待用户重试。"""
    db = SessionLocal()
    try:
        running_task_ids = list(
            db.scalars(
                select(ProductionTask.id).where(
                    ProductionTask.task_type == TaskType.PARSE_TEXTBOOK.value,
                    ProductionTask.status == TaskStatus.RUNNING.value,
                )
            )
        )
        if not running_task_ids:
            return

        db.execute(
            update(ProductionTask)
            .where(ProductionTask.id.in_(running_task_ids))
            .values(
                status=TaskStatus.FAILED.value,
                progress=100,
                error_code="TASK_INTERRUPTED",
                error_message="解析任务因服务重启中断，请重新解析",
                finished_at=utcnow(),
            )
        )
        db.execute(
            update(Textbook)
            .where(
                Textbook.id.in_(
                    select(ProductionTask.textbook_id).where(
                        ProductionTask.id.in_(running_task_ids)
                    )
                )
            )
            .values(
                status=TextbookStatus.FAILED.value,
                parse_error_code="TASK_INTERRUPTED",
                parse_error_message="解析任务因服务重启中断，请重新解析",
            )
        )
        db.commit()
    finally:
        db.close()


def start_queued_parse_tasks() -> None:
    """服务启动时恢复仍处于 queued 的任务，避免重启后永久排队。"""
    db = SessionLocal()
    try:
        task_ids = list(
            db.scalars(
                select(ProductionTask.id)
                .where(
                    ProductionTask.task_type == TaskType.PARSE_TEXTBOOK.value,
                    ProductionTask.status == TaskStatus.QUEUED.value,
                )
                .order_by(ProductionTask.created_at.asc(), ProductionTask.id.asc())
            )
        )
    finally:
        db.close()

    for task_id in task_ids:
        thread = threading.Thread(
            target=run_parse_task,
            args=(task_id,),
            daemon=True,
            name=f"parse-task-{task_id}",
        )
        thread.start()
