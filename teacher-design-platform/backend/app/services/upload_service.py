from __future__ import annotations

import hashlib
import json
import os
import shutil
import uuid
import zipfile
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.enums import TaskStatus, TaskType, TextbookStatus
from app.models.production_task import ProductionTask
from app.models.textbook import Textbook

ALLOWED_EXTENSIONS = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
ALLOWED_STAGES = {"primary", "junior", "senior"}
CHUNK_SIZE = 1024 * 1024


class UploadValidationError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 422) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def _safe_display_name(filename: str | None) -> str:
    raw = (filename or "").replace("\\", "/").split("/")[-1]
    raw = raw.replace("\x00", "").strip()
    if not raw:
        return "教材文件"
    return raw[:255]


def _clean_required(value: str, label: str, max_length: int) -> str:
    cleaned = (value or "").strip()
    if not cleaned:
        raise UploadValidationError("FIELD_REQUIRED", f"请填写{label}")
    if len(cleaned) > max_length:
        raise UploadValidationError(
            "FIELD_TOO_LONG", f"{label}不能超过 {max_length} 个字符"
        )
    return cleaned


async def _write_temp_file(
    upload: UploadFile, temp_path: Path
) -> tuple[int, str]:
    digest = hashlib.sha256()
    total = 0

    with temp_path.open("wb") as target:
        while True:
            chunk = await upload.read(CHUNK_SIZE)
            if not chunk:
                break
            total += len(chunk)
            if total > settings.max_upload_bytes:
                raise UploadValidationError(
                    "FILE_TOO_LARGE",
                    f"文件不能超过 {settings.max_upload_bytes // (1024 * 1024)} MB",
                    status_code=413,
                )
            digest.update(chunk)
            target.write(chunk)

    if total == 0:
        raise UploadValidationError("EMPTY_FILE", "上传的文件为空")

    return total, digest.hexdigest()


def _validate_file_content(temp_path: Path, extension: str) -> None:
    if extension == ".pdf":
        with temp_path.open("rb") as source:
            header = source.read(5)
        if header != b"%PDF-":
            raise UploadValidationError(
                "INVALID_FILE_CONTENT",
                "文件内容不是有效的 PDF，请重新导出后上传",
                status_code=415,
            )
        return

    if extension == ".docx":
        if not zipfile.is_zipfile(temp_path):
            raise UploadValidationError(
                "INVALID_FILE_CONTENT",
                "文件内容不是有效的 Word .docx，请另存为 .docx 后上传",
                status_code=415,
            )
        try:
            with zipfile.ZipFile(temp_path) as archive:
                names = set(archive.namelist())
        except zipfile.BadZipFile as exc:
            raise UploadValidationError(
                "INVALID_FILE_CONTENT",
                "Word 文件已损坏，无法读取",
                status_code=415,
            ) from exc
        if "[Content_Types].xml" not in names or "word/document.xml" not in names:
            raise UploadValidationError(
                "INVALID_FILE_CONTENT",
                "文件内容不是有效的 Word .docx，请重新导出后上传",
                status_code=415,
            )
        return

    raise UploadValidationError(
        "UNSUPPORTED_FILE_TYPE",
        "只支持 .pdf 和 .docx 文件",
        status_code=415,
    )


async def create_textbook_with_file(
    db: Session,
    *,
    title: str,
    subject: str,
    stage: str,
    edition: str,
    volume: str,
    rights_confirmed: bool,
    rights_note: str | None,
    upload: UploadFile,
) -> tuple[Textbook, ProductionTask]:
    settings.ensure_data_dirs()

    title = _clean_required(title, "教材名称", 200)
    subject = _clean_required(subject, "学科", 50)
    stage = _clean_required(stage, "学段", 20)
    edition = _clean_required(edition, "版本", 100)
    volume = _clean_required(volume, "册次", 20)
    rights_note = (rights_note or "").strip() or None

    if stage not in ALLOWED_STAGES:
        raise UploadValidationError("INVALID_STAGE", "学段取值不合法")
    if not rights_confirmed:
        raise UploadValidationError(
            "RIGHTS_NOT_CONFIRMED",
            "请先确认拥有该教材的使用授权",
        )

    display_name = _safe_display_name(upload.filename)
    extension = Path(display_name).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise UploadValidationError(
            "UNSUPPORTED_FILE_TYPE",
            "只支持 .pdf 和 .docx 文件",
            status_code=415,
        )

    storage_key = uuid.uuid4().hex
    relative_path = Path("uploads") / storage_key / f"original{extension}"
    final_dir = settings.data_dir / relative_path.parent
    final_path = settings.data_dir / relative_path
    temp_path = settings.tmp_dir / f"{storage_key}.part"

    file_size = 0
    file_hash = ""
    committed = False

    try:
        file_size, file_hash = await _write_temp_file(upload, temp_path)
        _validate_file_content(temp_path, extension)

        final_dir.mkdir(parents=True, exist_ok=True)
        os.replace(temp_path, final_path)

        textbook = Textbook(
            title=title,
            subject=subject,
            stage=stage,
            edition=edition,
            volume=volume,
            original_filename=display_name,
            stored_rel_path=relative_path.as_posix(),
            file_ext=extension.removeprefix("."),
            mime_type=ALLOWED_EXTENSIONS[extension],
            file_size_bytes=file_size,
            file_sha256=file_hash,
            status=TextbookStatus.PENDING.value,
            rights_confirmed=True,
            rights_note=rights_note,
        )
        db.add(textbook)
        db.flush()

        task = ProductionTask(
            textbook_id=textbook.id,
            task_type=TaskType.PARSE_TEXTBOOK.value,
            status=TaskStatus.QUEUED.value,
            progress=0,
            payload_json=json.dumps(
                {"stage": "queued", "format": extension.removeprefix(".")},
                ensure_ascii=False,
            ),
        )
        db.add(task)
        db.commit()
        committed = True
        db.refresh(textbook)
        db.refresh(task)
        return textbook, task
    except Exception:
        db.rollback()
        if not committed:
            shutil.rmtree(final_dir, ignore_errors=True)
        raise
    finally:
        if temp_path.exists():
            temp_path.unlink(missing_ok=True)
        await upload.close()
