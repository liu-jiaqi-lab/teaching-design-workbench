from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import utcnow
from app.models.enums import ChapterReviewStatus, ChapterSourceKind

if TYPE_CHECKING:
    from app.models.content_fragment import ContentFragment
    from app.models.production_task import ProductionTask
    from app.models.textbook import Textbook


class Chapter(Base):
    __tablename__ = "chapters"
    __table_args__ = (
        CheckConstraint(
            "node_type IN ('unit', 'chapter', 'section')",
            name="ck_chapters_node_type",
        ),
        CheckConstraint(
            "source_kind IN ('pdf_outline', 'pdf_heading', 'docx_heading', 'manual')",
            name="ck_chapters_source_kind",
        ),
        CheckConstraint(
            "review_status IN ('pending', 'confirmed')",
            name="ck_chapters_review_status",
        ),
        CheckConstraint(
            "order_index >= 1",
            name="ck_chapters_order_index",
        ),
        CheckConstraint(
            "page_start IS NULL OR page_start >= 1",
            name="ck_chapters_page_start",
        ),
        CheckConstraint(
            "page_end IS NULL OR page_end >= 1",
            name="ck_chapters_page_end",
        ),
        CheckConstraint(
            "page_start IS NULL OR page_end IS NULL OR page_end >= page_start",
            name="ck_chapters_page_range",
        ),
        Index("ix_chapters_tree", "textbook_id", "parent_id", "order_index"),
        Index("ix_chapters_page", "textbook_id", "page_start"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    textbook_id: Mapped[int] = mapped_column(
        ForeignKey("textbooks.id", ondelete="CASCADE"), nullable=False
    )
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("chapters.id", ondelete="CASCADE"), nullable=True
    )
    node_type: Mapped[str] = mapped_column(String(20), nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    original_title: Mapped[str | None] = mapped_column(String(300), nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)

    original_order_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    page_start: Mapped[int | None] = mapped_column(Integer, nullable=True)
    page_end: Mapped[int | None] = mapped_column(Integer, nullable=True)
    page_label_start: Mapped[str | None] = mapped_column(String(50), nullable=True)
    page_label_end: Mapped[str | None] = mapped_column(String(50), nullable=True)

    source_kind: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default=ChapterSourceKind.MANUAL.value,
        server_default=ChapterSourceKind.MANUAL.value,
    )
    source_locator_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    review_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=ChapterReviewStatus.PENDING.value,
        server_default=ChapterReviewStatus.PENDING.value,
    )
    is_manual: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="0"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    textbook: Mapped["Textbook"] = relationship("Textbook", back_populates="chapters")
    parent: Mapped["Chapter | None"] = relationship(
        "Chapter",
        remote_side="Chapter.id",
        back_populates="children",
    )
    children: Mapped[list["Chapter"]] = relationship(
        "Chapter",
        back_populates="parent",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    fragments: Mapped[list["ContentFragment"]] = relationship(
        "ContentFragment",
        back_populates="chapter",
    )
    tasks: Mapped[list["ProductionTask"]] = relationship(
        "ProductionTask",
        back_populates="chapter",
    )
