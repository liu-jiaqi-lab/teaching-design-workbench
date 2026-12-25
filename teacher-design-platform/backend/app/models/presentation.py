from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import utcnow

if TYPE_CHECKING:
    from app.models.chapter import Chapter
    from app.models.lesson_plan import LessonPlan
    from app.models.textbook import Textbook


class Presentation(Base):
    __tablename__ = "presentations"
    __table_args__ = (
        CheckConstraint(
            "status IN ('ready', 'failed')",
            name="ck_presentations_status",
        ),
        Index("ix_presentations_chapter", "chapter_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    textbook_id: Mapped[int] = mapped_column(
        ForeignKey("textbooks.id", ondelete="CASCADE"), nullable=False
    )
    chapter_id: Mapped[int] = mapped_column(
        ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False
    )
    lesson_plan_id: Mapped[int] = mapped_column(
        ForeignKey("lesson_plans.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    theme: Mapped[str] = mapped_column(
        String(50), nullable=False, default="classroom-clean", server_default="classroom-clean"
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="ready", server_default="ready"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    textbook: Mapped["Textbook"] = relationship("Textbook")
    chapter: Mapped["Chapter"] = relationship("Chapter")
    lesson_plan: Mapped["LessonPlan"] = relationship(
        "LessonPlan", back_populates="presentations"
    )
    slides: Mapped[list["PresentationSlide"]] = relationship(
        "PresentationSlide",
        back_populates="presentation",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="PresentationSlide.order_index",
    )


class PresentationSlide(Base):
    __tablename__ = "presentation_slides"
    __table_args__ = (
        UniqueConstraint(
            "presentation_id", "order_index", name="uq_slides_presentation_order"
        ),
        Index("ix_slides_presentation", "presentation_id", "order_index"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    presentation_id: Mapped[int] = mapped_column(
        ForeignKey("presentations.id", ondelete="CASCADE"), nullable=False
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)
    layout: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    content_json: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    presentation: Mapped["Presentation"] = relationship(
        "Presentation", back_populates="slides"
    )
