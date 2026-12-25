from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import utcnow
from app.models.enums import TextbookStatus

if TYPE_CHECKING:
    from app.models.chapter import Chapter
    from app.models.content_fragment import ContentFragment
    from app.models.production_task import ProductionTask


class Textbook(Base):
    __tablename__ = "textbooks"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'parsing', 'pending_review', 'completed', 'failed')",
            name="ck_textbooks_status",
        ),
        CheckConstraint(
            "stage IN ('primary', 'junior', 'senior')",
            name="ck_textbooks_stage",
        ),
        Index("ix_textbooks_status_created", "status", "created_at"),
        Index("ix_textbooks_sha256", "file_sha256"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    subject: Mapped[str] = mapped_column(String(50), nullable=False)
    stage: Mapped[str] = mapped_column(String(20), nullable=False)
    edition: Mapped[str] = mapped_column(String(100), nullable=False)
    volume: Mapped[str] = mapped_column(String(20), nullable=False)

    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_rel_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_ext: Mapped[str] = mapped_column(String(10), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    file_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    page_count: Mapped[int | None] = mapped_column(Integer, nullable=True)

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=TextbookStatus.PENDING.value,
        server_default=TextbookStatus.PENDING.value,
    )
    parse_paused: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="0"
    )
    parse_engine: Mapped[str | None] = mapped_column(String(100), nullable=True)
    parse_error_code: Mapped[str | None] = mapped_column(String(50), nullable=True)
    parse_error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    parsed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    rights_confirmed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    rights_note: Mapped[str | None] = mapped_column(String(500), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    chapters: Mapped[list["Chapter"]] = relationship(
        "Chapter",
        back_populates="textbook",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    fragments: Mapped[list["ContentFragment"]] = relationship(
        "ContentFragment",
        back_populates="textbook",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    tasks: Mapped[list["ProductionTask"]] = relationship(
        "ProductionTask",
        back_populates="textbook",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
