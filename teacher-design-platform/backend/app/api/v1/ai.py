from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from app.services.ai_service import get_ai_status

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/status")
def ai_status() -> dict[str, Any]:
    return get_ai_status()
