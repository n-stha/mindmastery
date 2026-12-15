from uuid import UUID

from pydantic import BaseModel


class QuizTopicStats(BaseModel):
    topic_id: UUID
    topic_name: str
    quizzes_completed: int
    correct_answers: int
    total_questions: int


class QuizStats(BaseModel):
    completed: int
    correct_answers: int
    total_questions: int
    by_topic: list[QuizTopicStats]


class FlashcardTopicStats(BaseModel):
    topic_id: UUID
    topic_name: str
    total_cards: int
    due_cards: int
    total_reviews: int
    passed_reviews: int
    failed_reviews: int


class FlashcardStats(BaseModel):
    total_cards: int
    due_cards: int
    total_reviews: int
    passed_reviews: int
    failed_reviews: int
    rating_counts: dict[str, int]
    by_topic: list[FlashcardTopicStats]


class DailyActivity(BaseModel):
    date: str
    quizzes: int
    flashcards: int


class StatsResponse(BaseModel):
    quizzes: QuizStats
    flashcards: FlashcardStats
    daily_activity: list[DailyActivity]


class StreakResponse(BaseModel):
    current_streak: int
    longest_streak: int