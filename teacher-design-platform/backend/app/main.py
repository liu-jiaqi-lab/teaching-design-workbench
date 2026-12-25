from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.v1 import api_router
from app.core.config import settings
from app.core.database import create_all_tables, ensure_schema_upgrades
from app.services.parse_service import (
    recover_interrupted_tasks,
    start_queued_parse_tasks,
)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    settings.ensure_data_dirs()
    if settings.auto_create_tables:
        create_all_tables()
    else:
        ensure_schema_upgrades()
    recover_interrupted_tasks()
    start_queued_parse_tasks()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="教师自有教材上传、解析与教学设计平台（第一阶段）",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


def _mount_frontend() -> None:
    dist: Path = settings.frontend_dist
    if not dist.is_dir():
        @app.get("/", include_in_schema=False)
        def root_without_frontend() -> dict[str, str]:
            return {
                "name": settings.app_name,
                "version": settings.app_version,
                "docs": "/docs",
                "message": "前端尚未构建，开发时请使用 frontend 的 Vite 服务。",
            }

        return

    assets_dir = dist / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str) -> FileResponse:
        if full_path.startswith("api/") or full_path in {
            "docs",
            "redoc",
            "openapi.json",
        }:
            raise HTTPException(status_code=404, detail="Not Found")

        candidate = (dist / full_path).resolve()
        if candidate.is_file() and (candidate == dist or dist in candidate.parents):
            return FileResponse(candidate)
        return FileResponse(dist / "index.html")


_mount_frontend()
