from __future__ import annotations

import shutil
from pathlib import Path
from typing import Annotated

import pymupdf

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.enums import TaskStatus, TaskType, TextbookStatus
from app.models.production_task import ProductionTask
from app.models.textbook import Textbook
from app.schemas.task import TaskRead, TaskResult
from app.schemas.textbook import TextbookDetail, TextbookRead
from app.services.parse_service import run_parse_task
from app.services.upload_service import UploadValidationError, create_textbook_with_file

router = APIRouter(prefix="/textbooks", tags=["textbooks"])

VALID_STATUSES = {item.value for item in TextbookStatus}


def _latest_task(db: Session, textbook_id: int) -> ProductionTask | None:
    return db.scalar(
        select(ProductionTask)
        .where(ProductionTask.textbook_id == textbook_id)
        .order_by(ProductionTask.created_at.desc(), ProductionTask.id.desc())
        .limit(1)
    )


def _task_payload(task: ProductionTask | None) -> TaskRead | None:
    if task is None:
        return None
    payload = TaskRead.model_validate(task)
    if task.result_json:
        try:
            payload.result = TaskResult.model_validate_json(task.result_json)
        except ValueError:
            payload.result = None
    return payload


def _detail_payload(db: Session, textbook: Textbook) -> TextbookDetail:
    task = _latest_task(db, textbook.id)
    payload = TextbookDetail.model_validate(textbook)
    payload.latest_task = _task_payload(task)
    return payload


@router.get("", response_model=list[TextbookRead])
def list_textbooks(
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    db: Session = Depends(get_db),
) -> list[Textbook]:
    if status_filter is not None and status_filter not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "INVALID_STATUS",
                "message": "教材状态筛选值不合法",
            },
        )

    statement = select(Textbook).order_by(Textbook.created_at.desc(), Textbook.id.desc())
    if status_filter is not None:
        statement = statement.where(Textbook.status == status_filter)
    return list(db.scalars(statement).all())


@router.get("/{textbook_id}/pages/{page_no}/image")
def textbook_page_image(
    textbook_id: int,
    page_no: int,
    db: Session = Depends(get_db),
) -> Response:
    textbook = db.get(Textbook, textbook_id)
    if textbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "TEXTBOOK_NOT_FOUND", "message": "教材不存在"},
        )
    if textbook.file_ext.lower() != "pdf":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "PAGE_IMAGE_UNAVAILABLE", "message": "Word 没有页面截图"},
        )
    if page_no < 1 or (textbook.page_count and page_no > textbook.page_count):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "PAGE_NOT_FOUND", "message": "页码不存在"},
        )
    source_path = settings.data_dir / Path(textbook.stored_rel_path)
    if not source_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "SOURCE_FILE_MISSING", "message": "原始文件不存在"},
        )
    try:
        document = pymupdf.open(str(source_path))
        page = document.load_page(page_no - 1)
        pixmap = page.get_pixmap(dpi=150, alpha=False)
        content = pixmap.tobytes("png")
        document.close()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "PAGE_RENDER_FAILED", "message": "页面截图生成失败"},
        ) from exc
    return Response(
        content=content,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@router.get("/{textbook_id}", response_model=TextbookDetail)
def get_textbook(textbook_id: int, db: Session = Depends(get_db)) -> TextbookDetail:
    textbook = db.get(Textbook, textbook_id)
    if textbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "TEXTBOOK_NOT_FOUND", "message": "教材不存在"},
        )
    return _detail_payload(db, textbook)


@router.post(
    "",
    response_model=TextbookDetail,
    status_code=status.HTTP_201_CREATED,
)
async def upload_textbook(
    title: Annotated[str, Form(min_length=1, max_length=200)],
    subject: Annotated[str, Form(min_length=1, max_length=50)],
    stage: Annotated[str, Form(min_length=1, max_length=20)],
    edition: Annotated[str, Form(min_length=1, max_length=100)],
    volume: Annotated[str, Form(min_length=1, max_length=20)],
    rights_confirmed: Annotated[bool, Form()],
    file: Annotated[UploadFile, File()],
    background_tasks: BackgroundTasks,
    rights_note: Annotated[str | None, Form(max_length=500)] = None,
    db: Session = Depends(get_db),
) -> TextbookDetail:
    try:
        textbook, task = await create_textbook_with_file(
            db,
            title=title,
            subject=subject,
            stage=stage,
            edition=edition,
            volume=volume,
            rights_confirmed=rights_confirmed,
            rights_note=rights_note,
            upload=file,
        )
    except UploadValidationError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message},
        ) from exc

    background_tasks.add_task(run_parse_task, task.id)
    return _detail_payload(db, textbook)


@router.post(
    "/{textbook_id}/pause",
    response_model=TextbookDetail,
)
def pause_parse(
    textbook_id: int, db: Session = Depends(get_db)
) -> TextbookDetail:
    textbook = db.get(Textbook, textbook_id)
    if textbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "TEXTBOOK_NOT_FOUND", "message": "教材不存在"},
        )
    if textbook.status not in {
        TextbookStatus.PENDING.value,
        TextbookStatus.PARSING.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "PARSE_PAUSE_NOT_ALLOWED",
                "message": "当前状态不能暂停解析",
            },
        )
    textbook.parse_paused = True
    db.commit()
    db.refresh(textbook)
    return _detail_payload(db, textbook)


@router.post(
    "/{textbook_id}/resume",
    response_model=TextbookDetail,
    status_code=status.HTTP_202_ACCEPTED,
)
def resume_parse(
    textbook_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> TextbookDetail:
    textbook = db.get(Textbook, textbook_id)
    if textbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "TEXTBOOK_NOT_FOUND", "message": "教材不存在"},
        )
    if not textbook.parse_paused:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "PARSE_NOT_PAUSED",
                "message": "当前教材没有处于暂停状态",
            },
        )
    textbook.parse_paused = False
    textbook.status = TextbookStatus.PARSING.value
    task = _latest_task(db, textbook.id)
    if task is None or task.status not in {
        TaskStatus.QUEUED.value,
        TaskStatus.RUNNING.value,
    }:
        task = ProductionTask(
            textbook_id=textbook.id,
            task_type=TaskType.PARSE_TEXTBOOK.value,
            status=TaskStatus.QUEUED.value,
            progress=5,
            payload_json='{"stage": "resume"}',
        )
        db.add(task)
    db.commit()
    db.refresh(textbook)
    db.refresh(task)
    background_tasks.add_task(run_parse_task, task.id)
    return _detail_payload(db, textbook)


@router.delete(
    "/{textbook_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_textbook(
    textbook_id: int, db: Session = Depends(get_db)
) -> Response:
    textbook = db.get(Textbook, textbook_id)
    if textbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "TEXTBOOK_NOT_FOUND", "message": "教材不存在"},
        )
    stored_path = textbook.stored_rel_path
    textbook.parse_paused = True
    db.commit()
    db.delete(textbook)
    db.commit()
    directory = (settings.data_dir / Path(stored_path)).parent
    if settings.upload_dir.resolve() in directory.resolve().parents:
        shutil.rmtree(directory, ignore_errors=True)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{textbook_id}/retry-parse",
    response_model=TextbookDetail,
    status_code=status.HTTP_202_ACCEPTED,
)
def retry_parse(
    textbook_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> TextbookDetail:
    textbook = db.get(Textbook, textbook_id)
    if textbook is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "TEXTBOOK_NOT_FOUND", "message": "教材不存在"},
        )
    if textbook.status != TextbookStatus.FAILED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "PARSE_RETRY_NOT_ALLOWED",
                "message": "只有解析失败的教材可以重新解析",
            },
        )

    task = ProductionTask(
        textbook_id=textbook.id,
        task_type=TaskType.PARSE_TEXTBOOK.value,
        status=TaskStatus.QUEUED.value,
        progress=0,
        payload_json='{"stage": "queued"}',
    )
    textbook.status = TextbookStatus.PENDING.value
    textbook.parse_error_code = None
    textbook.parse_error_message = None
    db.add(task)
    db.commit()
    db.refresh(textbook)
    db.refresh(task)

    background_tasks.add_task(run_parse_task, task.id)
    return _detail_payload(db, textbook)
