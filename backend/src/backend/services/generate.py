import logging
import random
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from backend.db.models import (
    Flashcard,
    FlashcardReview,
    Quiz,
    QuizQuestion,
    QuizQuestionData,
    Topic,
)
from backend.schemas.generate import (
    FlashcardOut,
    FlashcardReviewRequest,
    FlashcardReviewResult,
    GenerateRequest,
    GenerateResponse,
    QuizOut,
    QuizQuestionOut,
    QuizResult,
    QuizResultQuestion,
    QuizSubmitRequest,
)
from backend.services.llm_generation import generate_flashcards, generate_quiz
from backend.services.retrieval import sample_topic_chunks, search_topic_chunks
from backend.utils.srs import next_interval

logger = logging.getLogger(__name__)

MAX_CONTEXT_CHARS = 24000


async def _get_topic_id(session: AsyncSession, public_id: UUID) -> UUID:
    topic = (await session.scalars(select(Topic).where(Topic.public_id == public_id))).first()
    if topic is None:
        raise HTTPException(404, "Topic not found")
    return topic.id


async def _build_context(session: AsyncSession, topic_id: UUID, query: str | None) -> str:
    if query:
        hits = await search_topic_chunks(session, topic_id, query, k=12, max_distance=1.0)
    else:
        hits = await sample_topic_chunks(session, topic_id, limit=24)

    if not hits:
        raise HTTPException(409, "This topic has no processed file content to generate from")

    context = ""
    for hit in hits:
        piece = f"[{hit['filename']} #{hit['chunk_index']}]\n{hit['content']}\n\n"
        if len(context) + len(piece) > MAX_CONTEXT_CHARS:
            break
        context += piece
    return context


def _empty_generation() -> HTTPException:
    return HTTPException(
        502,
        detail={"code": "empty_generation", "message": "The model returned no usable items"},
    )


def _clean_questions(items: list[QuizQuestionData], count: int) -> list[QuizQuestionData]:
    cleaned: list[QuizQuestionData] = []
    seen: set[str] = set()

    for item in items:
        options = [o.strip() for o in item.options if o and o.strip()]
        if len(options) != 4 or len({o.lower() for o in options}) != 4:
            continue

        answer = next((o for o in options if o.lower() == item.answer.strip().lower()), None)
        key = item.question.strip().lower()
        if answer is None or not key or key in seen:
            continue

        seen.add(key)
        random.shuffle(options)
        cleaned.append(
            QuizQuestionData(
                question=item.question.strip(),
                options=options,
                answer=answer,
                explanation=item.explanation,
            )
        )

    return cleaned[:count]


async def _save_flashcards(session: AsyncSession, topic_id: UUID, items, count: int) -> GenerateResponse:
    seen: set[str] = set()
    cards: list[Flashcard] = []

    for item in items:
        front, back = item.front_text.strip(), item.back_text.strip()
        key = front.lower()
        if not front or not back or key in seen:
            continue
        seen.add(key)
        cards.append(Flashcard(topic_id=topic_id, front_text=front, back_text=back))
        if len(cards) == count:
            break

    if not cards:
        raise _empty_generation()

    session.add_all(cards)
    response = GenerateResponse(
        type="flashcards",
        flashcards=[
            FlashcardOut(
                id=c.id,
                front_text=c.front_text,
                back_text=c.back_text,
                repetition_duration=c.repetition_duration,
                due_at=c.due_at,
            )
            for c in cards
        ],
    )
    await session.commit()
    return response


async def _save_quiz(session: AsyncSession, topic_id: UUID, items, count: int) -> GenerateResponse:
    questions = _clean_questions(items, count)
    if not questions:
        raise _empty_generation()

    quiz = Quiz(topic_id=topic_id)
    session.add(quiz)
    await session.flush()

    rows = [
        QuizQuestion(
            quiz_id=quiz.id,
            position=i,
            question=q.question,
            options=q.options,
            answer=q.answer,
            explanation=q.explanation,
        )
        for i, q in enumerate(questions)
    ]
    session.add_all(rows)

    response = GenerateResponse(
        type="quiz",
        quiz=QuizOut(
            id=quiz.id,
            questions=[
                QuizQuestionOut(id=r.id, position=r.position, question=r.question, options=r.options)
                for r in rows
            ],
        ),
    )
    await session.commit()
    return response


async def generate_material(session: AsyncSession, public_id: UUID, req: GenerateRequest) -> GenerateResponse:
    """Generate flashcards or a quiz from the topic's files and store them."""
    topic_id = await _get_topic_id(session, public_id)
    query = req.query.strip() if req.query else None
    context = await _build_context(session, topic_id, query)

    try:
        if req.type == "flashcards":
            result = await generate_flashcards(context, req.count, query)
        else:
            result = await generate_quiz(context, req.count, query)
    except Exception as exc:
        logger.exception("generation failed (topic=%s type=%s)", topic_id, req.type)
        raise HTTPException(
            502,
            detail={"code": "llm_error", "message": f"{type(exc).__name__}: {exc}"},
        ) from exc

    if req.type == "flashcards":
        return await _save_flashcards(session, topic_id, result.flashcards, req.count)
    return await _save_quiz(session, topic_id, result.questions, req.count)


async def submit_quiz(session: AsyncSession, public_id: UUID, quiz_id: UUID, body: QuizSubmitRequest) -> QuizResult:
    """Grade a quiz once and store the answers and score."""
    topic_id = await _get_topic_id(session, public_id)

    quiz = await session.get(Quiz, quiz_id)
    if quiz is None or quiz.topic_id != topic_id:
        raise HTTPException(404, "Quiz not found")
    if quiz.completed_at is not None:
        raise HTTPException(409, "Quiz already submitted")

    questions = (
        await session.scalars(
            select(QuizQuestion).where(QuizQuestion.quiz_id == quiz_id).order_by(QuizQuestion.position)
        )
    ).all()
    known = {q.id for q in questions}

    selected: dict[UUID, str] = {}
    for answer in body.answers:
        if answer.question_id not in known:
            raise HTTPException(422, f"Unknown question {answer.question_id}")
        selected[answer.question_id] = answer.selected

    graded: list[QuizResultQuestion] = []
    score = 0
    for q in questions:
        choice = selected.get(q.id)
        correct = choice is not None and choice == q.answer
        q.selected_option = choice
        q.is_correct = correct
        score += int(correct)
        graded.append(
            QuizResultQuestion(
                question_id=q.id,
                position=q.position,
                question=q.question,
                options=q.options,
                selected=choice,
                answer=q.answer,
                is_correct=correct,
                explanation=q.explanation,
            )
        )

    completed_at = datetime.now(UTC)
    quiz.score = score
    quiz.completed_at = completed_at

    response = QuizResult(
        quiz_id=quiz.id,
        score=score,
        total=len(questions),
        completed_at=completed_at,
        questions=graded,
    )
    await session.commit()
    return response


async def review_flashcard(
    session: AsyncSession,
    public_id: UUID,
    flashcard_id: UUID,
    body: FlashcardReviewRequest,
) -> FlashcardReviewResult:
    """Record a 1 to 4 review, log it, and schedule the card's next due time."""
    topic_id = await _get_topic_id(session, public_id)

    card = await session.get(Flashcard, flashcard_id)
    if card is None or card.topic_id != topic_id:
        raise HTTPException(404, "Flashcard not found")

    before = card.repetition_duration
    after = next_interval(before, body.rating)
    now = datetime.now(UTC)

    card.repetition_duration = after
    card.due_at = now + timedelta(minutes=after)
    card.last_reviewed_at = now
    card.review_count += 1
    if body.rating == 1:
        card.lapse_count += 1

    session.add(
        FlashcardReview(
            flashcard_id=card.id,
            rating=body.rating,
            interval_before=before,
            interval_after=after,
            reviewed_at=now,
        )
    )

    response = FlashcardReviewResult(
        flashcard_id=card.id,
        repetition_duration=after,
        due_at=card.due_at,
    )
    await session.commit()
    return response