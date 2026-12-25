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
    from app.models.textbook import Textbook


class ContentFragment(Base):
    __tablename__ = "content_fragments"
    __table_args__ = (
        UniqueConstraint(
            "textbook_id", "source_order", name="uq_fragments_textbook_source_order"
        ),
        CheckConstraint("source_order >= 1", name="ck_fragments_source_order"),
        CheckConstraint("block_index >= 0", name="ck_fragments_block_index"),
        Index("ix_fragments_chapter_seq", "chapter_id", "seq_in_chapter"),
        Index("ix_fragments_textbook_page", "textbook_id", "page_no"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    textbook_id: Mapped[int] = mapped_column(
        ForeignKey("textbooks.id", ondelete="CASCADE"), nullable=False
    )
    chapter_id: Mapped[int | None] = mapped_column(
        ForeignKey("chapters.id", ondelete="SET NULL"), nullable=True
    )

    source_order: Mapped[int] = mapped_column(Integer, nullable=False)
    page_no: Mapped[int | None] = mapped_column(Integer, nullable=True)
    page_label: Mapped[str | None] = mapped_column(String(50), nullable=True)
    block_index: Mapped[int] = mapped_column(Integer, nullable=False)
    seq_in_chapter: Mapped[int | None] = mapped_column(Integer, nullable=True)
    block_type: Mapped[str] = mapped_column(String(20), nullable=False)

    text: Mapped[str] = mapped_column(Text, nullable=False)
    text_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    bbox_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_locator_json: Mapped[str] = mapped_column(Text, nullable=False)
    extractor: Mapped[str] = mapped_column(String(30), nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    textbook: Mapped["Textbook"] = relationship(
        "Textbook", back_populates="fragments"
    )
    chapter: Mapped["Chapter | None"] = relationship(
        "Chapter", back_populates="fragments"
    )
