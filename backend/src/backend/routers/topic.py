import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from backend.db.database import get_session
from backend.db.models import (
    Chat,
    Files,
    Flashcard,
    FlashcardReview,
    Message,
    Quiz,
    Topic,
)
from backend.schemas.topic import TopicRequest, TopicResponse

router = APIRouter(prefix="/topics", tags=["topic"])

logger = logging.getLogger(__name__)

SessionDep = Annotated[AsyncSession, Depends(get_session)]


def _last_activity_at():
    """SQL expression for a topic's latest interaction, excluding quiz and flashcard generation."""
    message = (
        select(func.max(Message.created_at))
        .select_from(Message)
        .join(Chat, Chat.id == Message.chat_id)
        .where(Chat.topic_id == Topic.id)
        .correlate(Topic)
        .scalar_subquery()
    )
    upload = (
        select(func.max(Files.uploaded_at))
        .where(Files.topic_id == Topic.id)
        .correlate(Topic)
        .scalar_subquery()
    )
    quiz = (
        select(func.max(Quiz.completed_at))
        .where(Quiz.topic_id == Topic.id)
        .correlate(Topic)
        .scalar_subquery()
    )
    review = (
        select(func.max(FlashcardReview.reviewed_at))
        .select_from(FlashcardReview)
        .join(Flashcard, Flashcard.id == FlashcardReview.flashcard_id)
        .where(Flashcard.topic_id == Topic.id)
        .correlate(Topic)
        .scalar_subquery()
    )
    return func.greatest(Topic.updated_at, message, upload, quiz, review)


async def _get_topic(session: SessionDep, public_id: str) -> Topic:
    result = await session.exec(
        select(Topic).where(Topic.public_id == public_id)
    )
    topic = result.one_or_none()

    if topic is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Topic not found.",
        )

    return topic


@router.get("/", response_model=list[TopicResponse])
async def get_topics(session: SessionDep) -> list[Topic]:
    try:
        result = await session.exec(
            select(Topic).order_by(_last_activity_at().desc())
        )
        return result.all()

    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve topics.",
        ) from exc


@router.get("/{public_id}", response_model=TopicResponse)
async def get_topic(
    public_id: str,
    session: SessionDep,
) -> Topic:
    try:
        return await _get_topic(session, public_id)

    except SQLAlchemyError as exc:
        logger.exception("Could not retrieve topic.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not retrieve the topic.",
        ) from exc


@router.post(
    "/",
    response_model=TopicResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_new_topic(
    request: TopicRequest,
    session: SessionDep,
) -> Topic:
    new_topic = Topic(name=request.name)

    try:
        session.add(new_topic)
        await session.commit()
        await session.refresh(new_topic)

        return new_topic

    except IntegrityError as exc:
        await session.rollback()
        logger.exception("Already exists.")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A topic with these details already exists.",
        ) from exc

    except SQLAlchemyError as exc:
        await session.rollback()
        logger.exception("Could not retrieve topic.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create the topic.",
        ) from exc


@router.put(
    "/{public_id}",
    response_model=TopicResponse,
    status_code=status.HTTP_200_OK,
)
async def update_topic(
    public_id: str,
    request: TopicRequest,
    session: SessionDep,
) -> Topic:
    try:
        topic = await _get_topic(session, public_id)

        topic.name = request.name

        await session.commit()
        await session.refresh(topic)

        return topic

    except HTTPException:
        raise

    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The update conflicts with a database constraint.",
        ) from exc

    except SQLAlchemyError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update the topic.",
        ) from exc


@router.delete(
    "/{public_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_topic(
    public_id: str,
    session: SessionDep,
) -> None:
    try:
        topic = await _get_topic(session, public_id)

        await session.delete(topic)
        await session.commit()

    except HTTPException:
        raise

    except SQLAlchemyError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not delete the topic.",
        ) from exc