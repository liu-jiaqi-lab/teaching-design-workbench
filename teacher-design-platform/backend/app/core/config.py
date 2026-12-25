from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _as_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass
class Settings:
    app_name: str = "教师教学设计平台"
    app_version: str = "0.1.0"
    base_dir: Path = field(default_factory=lambda: Path(__file__).resolve().parents[2])
    data_dir: Path = field(init=False)
    database_url: str = field(init=False)
    max_upload_bytes: int = field(init=False)
    auto_create_tables: bool = field(init=False)

    def __post_init__(self) -> None:
        configured_data_dir = os.getenv("DATA_DIR", "").strip()
        self.data_dir = (
            Path(configured_data_dir).expanduser().resolve()
            if configured_data_dir
            else self.base_dir / "data"
        )
        default_database_url = f"sqlite:///{(self.data_dir / 'app.db').as_posix()}"
        self.database_url = os.getenv("DATABASE_URL", "").strip() or default_database_url
        self.max_upload_bytes = int(
            os.getenv("MAX_UPLOAD_BYTES", str(100 * 1024 * 1024)).strip()
        )
        self.auto_create_tables = _as_bool(
            os.getenv("AUTO_CREATE_TABLES"), default=True
        )

    @property
    def upload_dir(self) -> Path:
        return self.data_dir / "uploads"

    @property
    def tmp_dir(self) -> Path:
        return self.data_dir / "tmp"

    @property
    def frontend_dist(self) -> Path:
        return self.base_dir.parent / "frontend" / "dist"

    def ensure_data_dirs(self) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        self.tmp_dir.mkdir(parents=True, exist_ok=True)


settings = Settings()
