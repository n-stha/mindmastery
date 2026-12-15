from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.database import get_session
from backend.schemas.generate import (
    FlashcardReviewRequest,
    FlashcardReviewResult,
    GenerateRequest,
    GenerateResponse,
    QuizResult,
    QuizSubmitRequest,
)
from backend.services.generate import (
    generate_material,
    review_flashcard,
    submit_quiz,
)

router = APIRouter(prefix="/topics", tags=["generation"])


@router.post("/{topic_id}/generate", response_model=GenerateResponse)
async def generate(topic_id: UUID, body: GenerateRequest, session: AsyncSession = Depends(get_session)):
    """Generate and store flashcards or a quiz from the topic's files."""
    return await generate_material(session, topic_id, body)


@router.post("/{topic_id}/quizzes/{quiz_id}/submit", response_model=QuizResult)
async def submit(topic_id: UUID, quiz_id: UUID, body: QuizSubmitRequest, session: AsyncSession = Depends(get_session)):
    """Grade a quiz and store the result."""
    return await submit_quiz(session, topic_id, quiz_id, body)


@router.post("/{topic_id}/flashcards/{flashcard_id}/review", response_model=FlashcardReviewResult)
async def review(
    topic_id: UUID,
    flashcard_id: UUID,
    body: FlashcardReviewRequest,
    session: AsyncSession = Depends(get_session),
):
    """Record a 1 to 4 review and reschedule the card."""
    return await review_flashcard(session, topic_id, flashcard_id, body)