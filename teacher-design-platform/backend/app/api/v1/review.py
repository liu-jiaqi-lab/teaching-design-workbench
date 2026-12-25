from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.review import (
    ChapterDetail,
    ReviewCompleteResult,
    ReviewData,
    TocSaveRequest,
)
from app.services.review_service import (
    ReviewError,
    complete_review,
    get_chapter_detail,
    get_review_data,
    save_toc,
)

router = APIRouter(prefix="/textbooks", tags=["review"])


def _raise(exc: ReviewError) -> None:
    raise HTTPException(
        status_code=exc.status_code,
        detail={"code": exc.code, "message": exc.message},
    ) from exc


@router.get("/{textbook_id}/chapters", response_model=ReviewData)
def chapters_data(
    textbook_id: int, db: Session = Depends(get_db)
) -> ReviewData:
    try:
        return get_review_data(db, textbook_id)
    except ReviewError as exc:
        _raise(exc)


@router.get("/{textbook_id}/review", response_model=ReviewData)
def review_data(
    textbook_id: int, db: Session = Depends(get_db)
) -> ReviewData:
    try:
        return get_review_data(db, textbook_id)
    except ReviewError as exc:
        _raise(exc)


@router.put("/{textbook_id}/toc", response_model=ReviewData)
def update_toc(
    textbook_id: int,
    payload: TocSaveRequest,
    db: Session = Depends(get_db),
) -> ReviewData:
    try:
        return save_toc(db, textbook_id, payload)
    except ReviewError as exc:
        _raise(exc)


@router.post(
    "/{textbook_id}/review/complete",
    response_model=ReviewCompleteResult,
)
def finish_review(
    textbook_id: int, db: Session = Depends(get_db)
) -> ReviewCompleteResult:
    try:
        return complete_review(db, textbook_id)
    except ReviewError as exc:
        _raise(exc)


@router.get(
    "/{textbook_id}/chapters/{chapter_id}",
    response_model=ChapterDetail,
)
def chapter_detail(
    textbook_id: int,
    chapter_id: int,
    db: Session = Depends(get_db),
) -> ChapterDetail:
    try:
        return get_chapter_detail(db, textbook_id, chapter_id)
    except ReviewError as exc:
        _raise(exc)
