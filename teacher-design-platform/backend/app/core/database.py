from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    pass


def _create_engine() -> Engine:
    is_sqlite = settings.database_url.startswith("sqlite")
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    return create_engine(
        settings.database_url,
        connect_args=connect_args,
        pool_pre_ping=True,
    )


engine = _create_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


@event.listens_for(engine, "connect")
def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
    if not settings.database_url.startswith("sqlite"):
        return
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
    finally:
        cursor.close()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_all_tables() -> None:
    # 确保模型已注册到 Base.metadata 后再建表。
    import app.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    ensure_schema_upgrades()


def ensure_schema_upgrades() -> None:
    """轻量兼容旧 SQLite 数据库；新库由 create_all 一次建好。"""
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    upgrades = [
        ("textbooks", "parse_paused", "BOOLEAN NOT NULL DEFAULT 0"),
        ("lesson_plan_sets", "selected_plan_id", "INTEGER"),
    ]
    for table_name, column_name, ddl_type in upgrades:
        if table_name not in tables:
            continue
        columns = {
            column["name"] for column in inspector.get_columns(table_name)
        }
        if column_name in columns:
            continue
        with engine.begin() as connection:
            connection.execute(
                text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {ddl_type}")
            )
