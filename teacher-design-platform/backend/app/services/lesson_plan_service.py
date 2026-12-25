from __future__ import annotations

import json
import logging
from collections import defaultdict
from datetime import datetime
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.base import utcnow
from app.models.chapter import Chapter
from app.models.content_fragment import ContentFragment
from app.models.enums import TextbookStatus
from app.models.lesson_plan import LessonPlan, LessonPlanSet
from app.models.textbook import Textbook
from app.schemas.lesson_plan import (
    LessonPlanRead,
    LessonPlanSetRead,
)
from app.services.ai_service import AIGenerationError, generate_lesson_plans
from app.services.plan_content import normalize_plan_content

logger = logging.getLogger(__name__)


class LessonPlanError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 409) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def _chapter_or_404(db: Session, chapter_id: int) -> Chapter:
    chapter = db.get(Chapter, chapter_id)
    if chapter is None:
        raise LessonPlanError("CHAPTER_NOT_FOUND", "章节不存在", status_code=404)
    return chapter


def _textbook_for_chapter(db: Session, chapter: Chapter) -> Textbook:
    textbook = db.get(Textbook, chapter.textbook_id)
    if textbook is None:
        raise LessonPlanError("TEXTBOOK_NOT_FOUND", "教材不存在", status_code=404)
    if textbook.status != TextbookStatus.COMPLETED.value:
        raise LessonPlanError(
            "REVIEW_NOT_COMPLETED",
            "只有完成校对的内容才能生成教学设计",
            status_code=409,
        )
    return textbook


def _subtree_chapter_ids(db: Session, chapter: Chapter) -> set[int]:
    chapters = list(
        db.scalars(select(Chapter).where(Chapter.textbook_id == chapter.textbook_id))
    )
    children: dict[int, list[Chapter]] = defaultdict(list)
    for item in chapters:
        if item.parent_id is not None:
            children[item.parent_id].append(item)

    ids: set[int] = set()

    def walk(node: Chapter) -> None:
        if node.id in ids:
            return
        ids.add(node.id)
        for child in children.get(node.id, []):
            walk(child)

    walk(chapter)
    return ids


def _fragments_for_chapter(
    db: Session, chapter: Chapter
) -> list[ContentFragment]:
    ids = _subtree_chapter_ids(db, chapter)
    fragments = list(
        db.scalars(
            select(ContentFragment)
            .where(
                ContentFragment.textbook_id == chapter.textbook_id,
                ContentFragment.chapter_id.in_(ids),
            )
            .order_by(ContentFragment.source_order.asc())
        )
    )
    if not fragments:
        raise LessonPlanError(
            "NO_CHAPTER_CONTENT",
            "本章节还没有关联原文片段，暂时不能生成教学设计",
            status_code=422,
        )
    return fragments


def _plan_read(plan: LessonPlan) -> LessonPlanRead:
    try:
        content = json.loads(plan.content_json)
    except ValueError:
        content = {}
    content = normalize_plan_content(content)
    return LessonPlanRead(
        id=plan.id,
        method_key=plan.method_key,
        method_name=plan.method_name,
        title=plan.title,
        summary=plan.summary,
        content=content,
    )


def lesson_plan_read(plan: LessonPlan) -> LessonPlanRead:
    return _plan_read(plan)


def update_lesson_plan(
    db: Session,
    plan_id: int,
    *,
    title: str,
    summary: str,
    content_update: dict[str, Any],
) -> LessonPlan:
    plan = db.get(LessonPlan, plan_id)
    if plan is None:
        raise LessonPlanError("LESSON_PLAN_NOT_FOUND", "教学设计不存在", status_code=404)

    plan_set = db.get(LessonPlanSet, plan.set_id)
    if plan_set is None or plan_set.status != "succeeded":
        raise LessonPlanError(
            "LESSON_PLAN_NOT_READY",
            "教学设计尚未生成完成",
            status_code=409,
        )

    clean_title = title.strip()
    if not clean_title:
        raise LessonPlanError(
            "LESSON_PLAN_TITLE_REQUIRED",
            "教学设计标题不能为空",
            status_code=422,
        )
    clean_summary = summary.strip()

    try:
        content = json.loads(plan.content_json)
    except ValueError:
        content = {}
    content = normalize_plan_content(content)
    for key in (
        "duration",
        "objectives",
        "key_points",
        "difficulties",
        "materials",
        "process",
        "blackboard",
        "homework",
        "assessment",
    ):
        if key in content_update:
            content[key] = content_update[key]

    # title and summary live in both the columns and the content payload.
    content["title"] = clean_title
    content["summary"] = clean_summary
    plan.title = clean_title
    plan.summary = clean_summary
    plan.content_json = json.dumps(content, ensure_ascii=False)
    db.commit()
    db.refresh(plan)
    return plan


def lesson_plan_set_read(db: Session, plan_set: LessonPlanSet) -> LessonPlanSetRead:
    plans = list(
        db.scalars(
            select(LessonPlan)
            .where(LessonPlan.set_id == plan_set.id)
            .order_by(LessonPlan.id.asc())
        )
    )
    return LessonPlanSetRead(
        id=plan_set.id,
        textbook_id=plan_set.textbook_id,
        chapter_id=plan_set.chapter_id,
        status=plan_set.status,
        provider=plan_set.provider,
        model=plan_set.model,
        error_code=plan_set.error_code,
        error_message=plan_set.error_message,
        selected_plan_id=plan_set.selected_plan_id,
        created_at=plan_set.created_at,
        completed_at=plan_set.completed_at,
        plans=[_plan_read(plan) for plan in plans],
    )


def create_lesson_plan_set(db: Session, chapter_id: int) -> LessonPlanSet:
    chapter = _chapter_or_404(db, chapter_id)
    _textbook_for_chapter(db, chapter)

    active = db.scalar(
        select(LessonPlanSet)
        .where(
            LessonPlanSet.chapter_id == chapter.id,
            LessonPlanSet.status.in_(["queued", "running"]),
        )
        .order_by(LessonPlanSet.id.desc())
    )
    if active is not None:
        raise LessonPlanError(
            "LESSON_PLAN_RUNNING",
            "本章节已有教学设计正在生成，请稍候",
            status_code=409,
        )

    plan_set = LessonPlanSet(
        textbook_id=chapter.textbook_id,
        chapter_id=chapter.id,
        status="queued",
    )
    db.add(plan_set)
    db.commit()
    db.refresh(plan_set)
    return plan_set


def _fail_set(db: Session, set_id: int, code: str, message: str) -> None:
    db.rollback()
    plan_set = db.get(LessonPlanSet, set_id)
    if plan_set is None:
        return
    plan_set.status = "failed"
    plan_set.error_code = code
    plan_set.error_message = message
    plan_set.completed_at = utcnow()
    db.commit()


def run_lesson_plan_task(set_id: int) -> None:
    db = SessionLocal()
    try:
        plan_set = db.get(LessonPlanSet, set_id)
        if plan_set is None or plan_set.status != "queued":
            return
        plan_set.status = "running"
        plan_set.error_code = None
        plan_set.error_message = None
        db.commit()

        try:
            chapter = db.get(Chapter, plan_set.chapter_id)
            if chapter is None:
                raise LessonPlanError("CHAPTER_NOT_FOUND", "章节不存在", status_code=404)
            textbook = _textbook_for_chapter(db, chapter)
            fragments = _fragments_for_chapter(db, chapter)
            result = generate_lesson_plans(textbook, chapter, fragments)

            db.execute(delete(LessonPlan).where(LessonPlan.set_id == plan_set.id))
            for plan in result.plans:
                content = dict(plan)
                content.setdefault("citations", [])
                db.add(
                    LessonPlan(
                        set_id=plan_set.id,
                        method_key=str(plan.get("method_key") or "custom"),
                        method_name=str(plan.get("method_name") or "教学设计"),
                        title=str(plan.get("title") or f"《{chapter.title}》教学设计"),
                        summary=str(plan.get("summary") or ""),
                        content_json=json.dumps(content, ensure_ascii=False),
                    )
                )

            plan_set.status = "succeeded"
            plan_set.provider = result.provider
            plan_set.model = result.model
            plan_set.completed_at = utcnow()
            plan_set.error_code = None
            plan_set.error_message = None
            db.commit()
        except (AIGenerationError, LessonPlanError) as exc:
            _fail_set(db, plan_set.id, exc.code, exc.message)
        except Exception:
            logger.exception("lesson plan generation failed for set %s", set_id)
            _fail_set(
                db,
                plan_set.id,
                "LESSON_PLAN_INTERNAL_ERROR",
                "教学设计生成过程中发生内部错误，请重试",
            )
    finally:
        db.close()


def get_lesson_plan_set(db: Session, set_id: int) -> LessonPlanSetRead:
    plan_set = db.get(LessonPlanSet, set_id)
    if plan_set is None:
        raise LessonPlanError("LESSON_PLAN_SET_NOT_FOUND", "教学设计任务不存在", status_code=404)
    return lesson_plan_set_read(db, plan_set)


def retry_lesson_plan_set(db: Session, set_id: int) -> LessonPlanSet:
    plan_set = db.get(LessonPlanSet, set_id)
    if plan_set is None:
        raise LessonPlanError("LESSON_PLAN_SET_NOT_FOUND", "教学设计任务不存在", status_code=404)
    if plan_set.status != "failed":
        raise LessonPlanError(
            "LESSON_PLAN_RETRY_NOT_ALLOWED",
            "只有生成失败的教学设计可以重试",
            status_code=409,
        )
    plan_set.status = "queued"
    plan_set.error_code = None
    plan_set.error_message = None
    plan_set.completed_at = None
    db.commit()
    db.refresh(plan_set)
    return plan_set


def select_lesson_plan(db: Session, set_id: int, plan_id: int) -> LessonPlanSet:
    plan_set = db.get(LessonPlanSet, set_id)
    if plan_set is None:
        raise LessonPlanError(
            "LESSON_PLAN_SET_NOT_FOUND", "教学设计任务不存在", status_code=404
        )
    plan = db.get(LessonPlan, plan_id)
    if plan is None or plan.set_id != plan_set.id:
        raise LessonPlanError(
            "LESSON_PLAN_NOT_FOUND", "教学设计不属于当前方案组", status_code=404
        )
    if plan_set.status != "succeeded":
        raise LessonPlanError(
            "LESSON_PLAN_NOT_READY",
            "教学设计尚未生成完成",
            status_code=409,
        )
    plan_set.selected_plan_id = plan.id
    db.commit()
    db.refresh(plan_set)
    return plan_set


def selected_plan_or_404(db: Session, plan_id: int) -> tuple[LessonPlan, LessonPlanSet, Chapter, Textbook]:
    plan = db.get(LessonPlan, plan_id)
    if plan is None:
        raise LessonPlanError("LESSON_PLAN_NOT_FOUND", "教学设计不存在", status_code=404)
    plan_set = db.get(LessonPlanSet, plan.set_id)
    if plan_set is None or plan_set.status != "succeeded":
        raise LessonPlanError(
            "LESSON_PLAN_NOT_READY",
            "教学设计尚未生成完成",
            status_code=409,
        )
    chapter = db.get(Chapter, plan_set.chapter_id)
    if chapter is None:
        raise LessonPlanError("CHAPTER_NOT_FOUND", "章节不存在", status_code=404)
    textbook = _textbook_for_chapter(db, chapter)
    return plan, plan_set, chapter, textbook
