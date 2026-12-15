from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.database import get_session
from backend.schemas.stats import StatsResponse, StreakResponse
from backend.services.stats import build_stats, build_streak

router = APIRouter(tags=["stats"])


@router.get("/stats", response_model=StatsResponse)
async def get_stats(
    topic_id: UUID | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    timezone: str = "UTC",
    session: AsyncSession = Depends(get_session),
):
    return await build_stats(session, topic_id, start_date, end_date, timezone)


@router.get("/stats/streak", response_model=StreakResponse)
async def get_streak(
    timezone: str = "UTC",
    session: AsyncSession = Depends(get_session),
):
    return await build_streak(session, timezone)