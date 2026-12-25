from __future__ import annotations

from urllib.parse import quote

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.lesson_plan import LessonPlanSet
from app.schemas.lesson_plan import (
    PresentationCreateRequest,
    PresentationRead,
    PresentationSummary,
    PresentationUpdate,
    LessonPlanRead,
    LessonPlanSetRead,
    LessonPlanUpdate,
    SelectPlanRequest,
)
from app.services.lesson_plan_export_service import (
    export_lesson_plan_docx,
    export_lesson_plan_set_docx,
)
from app.services.lesson_plan_service import (
    LessonPlanError,
    create_lesson_plan_set,
    get_lesson_plan_set,
    lesson_plan_read,
    lesson_plan_set_read,
    retry_lesson_plan_set,
    run_lesson_plan_task,
    select_lesson_plan,
    selected_plan_or_404,
    update_lesson_plan,
)
from app.services.ppt_service import (
    create_presentation,
    export_presentation,
    get_presentation,
    list_presentations,
    update_presentation,
)

router = APIRouter(tags=["lesson-plans"])


def _raise(exc: LessonPlanError) -> None:
    raise HTTPException(
        status_code=exc.status_code,
        detail={"code": exc.code, "message": exc.message},
    ) from exc


@router.post(
    "/chapters/{chapter_id}/lesson-plan-sets",
    response_model=LessonPlanSetRead,
    status_code=202,
)
def start_lesson_plan_set(
    chapter_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> LessonPlanSetRead:
    try:
        plan_set = create_lesson_plan_set(db, chapter_id)
    except LessonPlanError as exc:
        _raise(exc)
    background_tasks.add_task(run_lesson_plan_task, plan_set.id)
    return lesson_plan_set_read(db, plan_set)


@router.get(
    "/lesson-plan-sets/{set_id}",
    response_model=LessonPlanSetRead,
)
def read_lesson_plan_set(
    set_id: int, db: Session = Depends(get_db)
) -> LessonPlanSetRead:
    try:
        return get_lesson_plan_set(db, set_id)
    except LessonPlanError as exc:
        _raise(exc)


@router.post(
    "/lesson-plan-sets/{set_id}/retry",
    response_model=LessonPlanSetRead,
    status_code=202,
)
def retry_lesson_plan_set_endpoint(
    set_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> LessonPlanSetRead:
    try:
        plan_set = retry_lesson_plan_set(db, set_id)
    except LessonPlanError as exc:
        _raise(exc)
    background_tasks.add_task(run_lesson_plan_task, plan_set.id)
    return lesson_plan_set_read(db, plan_set)


@router.post(
    "/lesson-plan-sets/{set_id}/select",
    response_model=LessonPlanSetRead,
)
def select_plan(
    set_id: int,
    payload: SelectPlanRequest,
    db: Session = Depends(get_db),
) -> LessonPlanSetRead:
    try:
        plan_set = select_lesson_plan(db, set_id, payload.plan_id)
    except LessonPlanError as exc:
        _raise(exc)
    return lesson_plan_set_read(db, plan_set)


def _docx_response(data: bytes, filename: str) -> Response:
    return Response(
        content=data,
        media_type=(
            "application/vnd.openxmlformats-officedocument."
            "wordprocessingml.document"
        ),
        headers={
            "Content-Disposition": (
                f"attachment; filename=lesson-plan.docx; "
                f"filename*=UTF-8''{quote(filename)}"
            )
        },
    )


@router.get("/lesson-plan-sets/{set_id}/export")
def export_plan_set(
    set_id: int, db: Session = Depends(get_db)
) -> Response:
    plan_set = db.get(LessonPlanSet, set_id)
    if plan_set is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "LESSON_PLAN_SET_NOT_FOUND", "message": "教学设计任务不存在"},
        )
    if plan_set.status != "succeeded" or not plan_set.plans:
        raise HTTPException(
            status_code=409,
            detail={"code": "LESSON_PLAN_NOT_READY", "message": "教学设计尚未生成完成"},
        )
    data = export_lesson_plan_set_docx(
        plan_set, plan_set.textbook, plan_set.chapter
    )
    return _docx_response(data, f"{plan_set.chapter.title}_三套教学设计.docx")


@router.get("/lesson-plans/{plan_id}/export")
def export_plan(
    plan_id: int, db: Session = Depends(get_db)
) -> Response:
    plan, _plan_set, chapter, textbook = selected_plan_or_404(db, plan_id)
    data = export_lesson_plan_docx(plan, textbook, chapter)
    return _docx_response(data, f"{chapter.title}_{plan.method_name}.docx")


@router.put("/lesson-plans/{plan_id}", response_model=LessonPlanRead)
def update_plan(
    plan_id: int,
    payload: LessonPlanUpdate,
    db: Session = Depends(get_db),
) -> LessonPlanRead:
    try:
        plan = update_lesson_plan(
            db,
            plan_id,
            title=payload.title,
            summary=payload.summary,
            content_update=payload.content.model_dump(),
        )
    except LessonPlanError as exc:
        _raise(exc)
    return lesson_plan_read(plan)


@router.post(
    "/lesson-plans/{plan_id}/presentations",
    response_model=PresentationRead,
    status_code=201,
)
def create_presentation_endpoint(
    plan_id: int,
    payload: PresentationCreateRequest | None = None,
    db: Session = Depends(get_db),
) -> PresentationRead:
    try:
        return create_presentation(
            db, plan_id, theme=(payload.theme if payload else "classroom-clean")
        )
    except LessonPlanError as exc:
        _raise(exc)


@router.get("/presentations", response_model=list[PresentationSummary])
def read_presentations(
    limit: int = 30, db: Session = Depends(get_db)
) -> list[PresentationSummary]:
    return list_presentations(db, limit=min(max(limit, 1), 100))


@router.get(
    "/presentations/{presentation_id}",
    response_model=PresentationRead,
)
def read_presentation(
    presentation_id: int, db: Session = Depends(get_db)
) -> PresentationRead:
    try:
        return get_presentation(db, presentation_id)
    except LessonPlanError as exc:
        _raise(exc)


@router.put(
    "/presentations/{presentation_id}",
    response_model=PresentationRead,
)
def save_presentation(
    presentation_id: int,
    payload: PresentationUpdate,
    db: Session = Depends(get_db),
) -> PresentationRead:
    try:
        return update_presentation(
            db,
            presentation_id,
            title=payload.title,
            theme=payload.theme,
            slides=payload.slides,
        )
    except LessonPlanError as exc:
        _raise(exc)


@router.get("/presentations/{presentation_id}/export")
def export_presentation_endpoint(
    presentation_id: int, db: Session = Depends(get_db)
) -> Response:
    try:
        buffer, filename = export_presentation(db, presentation_id)
    except LessonPlanError as exc:
        _raise(exc)
    return Response(
        content=buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"
        },
    )
