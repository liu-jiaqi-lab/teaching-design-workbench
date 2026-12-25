from fastapi import APIRouter

from app.api.v1 import ai, health, lesson_plans, review, textbooks

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(ai.router)
api_router.include_router(textbooks.router)
api_router.include_router(review.router)
api_router.include_router(lesson_plans.router)

__all__ = ["api_router"]
