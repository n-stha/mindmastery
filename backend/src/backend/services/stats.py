from datetime import UTC, date, datetime, time, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException
from sqlalchemy import Date, cast, func, literal_column, union
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from backend.db.models import Flashcard, FlashcardReview, Quiz, QuizQuestion, Topic
from backend.schemas.stats import (
    DailyActivity,
    FlashcardStats,
    FlashcardTopicStats,
    QuizStats,
    QuizTopicStats,
    StatsResponse,
    StreakResponse,
)


def _zone(timezone: str) -> ZoneInfo:
    try:
        return ZoneInfo(timezone)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise HTTPException(422, "Unknown timezone") from exc


def _bounds(
    start_date: date | None, end_date: date | None, zone: ZoneInfo
) -> tuple[datetime | None, datetime | None]:
    if start_date and end_date and start_date > end_date:
        raise HTTPException(422, "start_date must be on or before end_date")

    start = datetime.combine(start_date, time.min, tzinfo=zone) if start_date else None
    end = (
        datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=zone)
        if end_date
        else None
    )
    return start, end


async def _resolve_topic(session: AsyncSession, public_id: UUID | None) -> UUID | None:
    if public_id is None:
        return None
    topic = (await session.scalars(select(Topic).where(Topic.public_id == public_id))).first()
    if topic is None:
        raise HTTPException(404, "Topic not found")
    return topic.id


def _quiz_conditions(topic_pk: UUID | None, start: datetime | None, end: datetime | None) -> list:
    conditions = [Quiz.completed_at.is_not(None)]
    if start:
        conditions.append(Quiz.completed_at >= start)
    if end:
        conditions.append(Quiz.completed_at < end)
    if topic_pk:
        conditions.append(Quiz.topic_id == topic_pk)
    return conditions


def _review_conditions(topic_pk: UUID | None, start: datetime | None, end: datetime | None) -> list:
    conditions = []
    if start:
        conditions.append(FlashcardReview.reviewed_at >= start)
    if end:
        conditions.append(FlashcardReview.reviewed_at < end)
    if topic_pk:
        conditions.append(Flashcard.topic_id == topic_pk)
    return conditions


async def _quiz_stats(
    session: AsyncSession,
    topic_pk: UUID | None,
    start: datetime | None,
    end: datetime | None,
) -> QuizStats:
    stmt = (
        select(
            Topic.public_id,
            Topic.name,
            func.count(Quiz.id.distinct()),
            func.count(QuizQuestion.id),
            func.count(QuizQuestion.id).filter(QuizQuestion.is_correct.is_(True)),
        )
        .select_from(Quiz)
        .join(Topic, Topic.id == Quiz.topic_id)
        .join(QuizQuestion, QuizQuestion.quiz_id == Quiz.id)
        .where(*_quiz_conditions(topic_pk, start, end))
        .group_by(Topic.id, Topic.public_id, Topic.name)
        .order_by(func.lower(Topic.name))
    )

    by_topic = [
        QuizTopicStats(
            topic_id=public_id,
            topic_name=name,
            quizzes_completed=quizzes,
            correct_answers=correct,
            total_questions=questions,
        )
        for public_id, name, quizzes, questions, correct in (await session.execute(stmt)).all()
    ]

    return QuizStats(
        completed=sum(t.quizzes_completed for t in by_topic),
        correct_answers=sum(t.correct_answers for t in by_topic),
        total_questions=sum(t.total_questions for t in by_topic),
        by_topic=by_topic,
    )


async def _flashcard_stats(
    session: AsyncSession,
    topic_pk: UUID | None,
    start: datetime | None,
    end: datetime | None,
) -> FlashcardStats:
    now = datetime.now(UTC)

    card_conditions = []
    if topic_pk:
        card_conditions.append(Flashcard.topic_id == topic_pk)

    card_stmt = (
        select(
            Topic.public_id,
            Topic.name,
            func.count(Flashcard.id),
            func.count(Flashcard.id).filter(Flashcard.due_at <= now),
        )
        .select_from(Flashcard)
        .join(Topic, Topic.id == Flashcard.topic_id)
        .where(*card_conditions)
        .group_by(Topic.id, Topic.public_id, Topic.name)
    )

    review_stmt = (
        select(
            Topic.public_id,
            Topic.name,
            *[
                func.count(FlashcardReview.id).filter(FlashcardReview.rating == rating)
                for rating in (1, 2, 3, 4)
            ],
        )
        .select_from(FlashcardReview)
        .join(Flashcard, Flashcard.id == FlashcardReview.flashcard_id)
        .join(Topic, Topic.id == Flashcard.topic_id)
        .where(*_review_conditions(topic_pk, start, end))
        .group_by(Topic.id, Topic.public_id, Topic.name)
    )

    topics: dict[UUID, FlashcardTopicStats] = {}

    def entry(public_id: UUID, name: str) -> FlashcardTopicStats:
        if public_id not in topics:
            topics[public_id] = FlashcardTopicStats(
                topic_id=public_id,
                topic_name=name,
                total_cards=0,
                due_cards=0,
                total_reviews=0,
                passed_reviews=0,
                failed_reviews=0,
            )
        return topics[public_id]

    for public_id, name, total, due in (await session.execute(card_stmt)).all():
        item = entry(public_id, name)
        item.total_cards = total
        item.due_cards = due

    rating_counts = {"1": 0, "2": 0, "3": 0, "4": 0}
    for public_id, name, r1, r2, r3, r4 in (await session.execute(review_stmt)).all():
        item = entry(public_id, name)
        item.total_reviews = r1 + r2 + r3 + r4
        item.passed_reviews = r3 + r4
        item.failed_reviews = r1 + r2
        for key, value in zip(rating_counts, (r1, r2, r3, r4)):
            rating_counts[key] += value

    by_topic = sorted(topics.values(), key=lambda t: t.topic_name.lower())

    return FlashcardStats(
        total_cards=sum(t.total_cards for t in by_topic),
        due_cards=sum(t.due_cards for t in by_topic),
        total_reviews=sum(t.total_reviews for t in by_topic),
        passed_reviews=sum(t.passed_reviews for t in by_topic),
        failed_reviews=sum(t.failed_reviews for t in by_topic),
        rating_counts=rating_counts,
        by_topic=by_topic,
    )


async def _daily_activity(
    session: AsyncSession,
    timezone: str,
    topic_pk: UUID | None,
    start: datetime | None,
    end: datetime | None,
) -> list[DailyActivity]:
    quiz_day = cast(func.timezone(timezone, Quiz.completed_at), Date).label("day")
    review_day = cast(func.timezone(timezone, FlashcardReview.reviewed_at), Date).label("day")

    quiz_stmt = (
        select(quiz_day, func.count(Quiz.id))
        .where(*_quiz_conditions(topic_pk, start, end))
        .group_by(literal_column("day"))
    )
    review_stmt = (
        select(review_day, func.count(FlashcardReview.id))
        .select_from(FlashcardReview)
        .join(Flashcard, Flashcard.id == FlashcardReview.flashcard_id)
        .where(*_review_conditions(topic_pk, start, end))
        .group_by(literal_column("day"))
    )

    days: dict[date, list[int]] = {}
    for day, count in (await session.execute(quiz_stmt)).all():
        days.setdefault(day, [0, 0])[0] = count
    for day, count in (await session.execute(review_stmt)).all():
        days.setdefault(day, [0, 0])[1] = count

    return [
        DailyActivity(date=day.isoformat(), quizzes=quizzes, flashcards=flashcards)
        for day, (quizzes, flashcards) in sorted(days.items())
    ]


async def build_stats(
    session: AsyncSession,
    topic_id: UUID | None,
    start_date: date | None,
    end_date: date | None,
    timezone: str = "UTC",
) -> StatsResponse:
    """Aggregate quiz, flashcard and daily activity stats, optionally filtered."""
    zone = _zone(timezone)
    start, end = _bounds(start_date, end_date, zone)
    topic_pk = await _resolve_topic(session, topic_id)

    return StatsResponse(
        quizzes=await _quiz_stats(session, topic_pk, start, end),
        flashcards=await _flashcard_stats(session, topic_pk, start, end),
        daily_activity=await _daily_activity(session, timezone, topic_pk, start, end),
    )


def compute_streaks(days: set[date], today: date) -> tuple[int, int]:
    """Return (current, longest) streaks from a set of active days."""
    current = 0
    cursor = today if today in days else today - timedelta(days=1)
    while cursor in days:
        current += 1
        cursor -= timedelta(days=1)

    longest = run = 0
    previous: date | None = None
    for day in sorted(days):
        run = run + 1 if previous is not None and day - previous == timedelta(days=1) else 1
        longest = max(longest, run)
        previous = day

    return current, longest


async def build_streak(session: AsyncSession, timezone: str) -> StreakResponse:
    """Consecutive days with a quiz completion or flashcard review."""
    zone = _zone(timezone)

    quiz_days = select(cast(func.timezone(timezone, Quiz.completed_at), Date)).where(
        Quiz.completed_at.is_not(None)
    )
    review_days = select(cast(func.timezone(timezone, FlashcardReview.reviewed_at), Date))

    rows = (await session.execute(union(quiz_days, review_days))).scalars().all()
    current, longest = compute_streaks(set(rows), datetime.now(zone).date())

    return StreakResponse(current_streak=current, longest_streak=longest)