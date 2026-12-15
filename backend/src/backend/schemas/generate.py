from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class GenerateRequest(BaseModel):
    type: Literal["quiz", "flashcards"]
    query: str | None = Field(default=None, max_length=500)
    count: int = Field(default=10, ge=1, le=30)


class FlashcardOut(BaseModel):
    id: UUID
    front_text: str
    back_text: str
    repetition_duration: int
    due_at: datetime


class QuizQuestionOut(BaseModel):
    id: UUID
    position: int
    question: str
    options: list[str]


class QuizOut(BaseModel):
    id: UUID
    questions: list[QuizQuestionOut]


class GenerateResponse(BaseModel):
    type: Literal["quiz", "flashcards"]
    flashcards: list[FlashcardOut] | None = None
    quiz: QuizOut | None = None


class QuizAnswer(BaseModel):
    question_id: UUID
    selected: str


class QuizSubmitRequest(BaseModel):
    answers: list[QuizAnswer]


class QuizResultQuestion(BaseModel):
    question_id: UUID
    position: int
    question: str
    options: list[str]
    selected: str | None
    answer: str
    is_correct: bool
    explanation: str | None


class QuizResult(BaseModel):
    quiz_id: UUID
    score: int
    total: int
    completed_at: datetime
    questions: list[QuizResultQuestion]


class FlashcardReviewRequest(BaseModel):
    rating: int = Field(ge=1, le=4)


class FlashcardReviewResult(BaseModel):
    flashcard_id: UUID
    repetition_duration: int
    due_at: datetime