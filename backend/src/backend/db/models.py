from datetime import datetime, UTC
from enum import Enum
from uuid import UUID, uuid4, uuid7

from sqlmodel import SQLModel, Field
from sqlalchemy import DateTime, String, UniqueConstraint, ARRAY
from sqlalchemy.dialects.postgresql import JSONB
from pgvector.sqlalchemy import VECTOR


def _utcnow() -> datetime:
    return datetime.now(UTC)


class UUIDModel(SQLModel):
    id: UUID = Field(default_factory=uuid7, primary_key=True)


class TimestampedModel(SQLModel):
    created_at: datetime = Field(
        default_factory=_utcnow,
        sa_type=DateTime(timezone=True),
        nullable=False,
    )
    updated_at: datetime = Field(
        default_factory=_utcnow,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": _utcnow},
    )


class DatabaseModel(UUIDModel, TimestampedModel):
    pass


class Topic(DatabaseModel, table=True):
    __tablename__ = "topics"

    name: str
    public_id: UUID = Field(default_factory=uuid4)


class MessageRole(str, Enum):
    USER = "user"
    ASSISTANT = "assistant"
    SYSTEM = "system"


class Message(DatabaseModel, table=True):
    __tablename__ = "messages"

    content: str
    role: MessageRole
    chat_id: UUID = Field(foreign_key="chats.id", ondelete="CASCADE")
    sources: dict = Field(sa_type=JSONB)


class Chat(DatabaseModel, table=True):
    __tablename__ = "chats"

    title: str
    topic_id: UUID = Field(foreign_key="topics.id", ondelete="CASCADE")


class FileStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class Files(UUIDModel, table=True):
    __tablename__ = "files"

    __table_args__ = (
        UniqueConstraint("topic_id", "sha256", name="uq_files_topic_sha256"),
    )

    sha256: str
    filename: str
    filetype: str
    path: str
    size: int

    uploaded_at: datetime = Field(
        default_factory=_utcnow,
        sa_type=DateTime(timezone=True),
        nullable=False,
    )

    topic_id: UUID = Field(foreign_key="topics.id", ondelete="CASCADE")
    status: FileStatus = Field(
        default=FileStatus.PENDING,
        sa_type=String,
        index=True,
    )
    error_message: str | None = None


class FileChunks(UUIDModel, table=True):
    __tablename__ = "file_chunks"

    file_id: UUID = Field(foreign_key="files.id", ondelete="CASCADE")
    content: str
    chunk_index: int
    embedding: list[float] = Field(sa_type=VECTOR(384))


class GeneratedMaterialModel(DatabaseModel):
    topic_id: UUID = Field(foreign_key="topics.id", ondelete="CASCADE")


class FlashcardData(SQLModel):
    front_text: str
    back_text: str


class FlashcardList(SQLModel):
    flashcards: list[FlashcardData]


class Flashcard(GeneratedMaterialModel, FlashcardData, table=True):
    __tablename__ = "flashcards"

    repetition_duration: int = 1
    due_at: datetime = Field(
        default_factory=_utcnow,
        sa_type=DateTime(timezone=True),
        index=True,
    )
    last_reviewed_at: datetime | None = Field(
        default=None,
        sa_type=DateTime(timezone=True),
    )
    review_count: int = 0
    lapse_count: int = 0


class FlashcardReview(UUIDModel, table=True):
    __tablename__ = "flashcard_reviews"

    flashcard_id: UUID = Field(
        foreign_key="flashcards.id",
        ondelete="CASCADE",
        index=True,
    )
    rating: int
    interval_before: int
    interval_after: int
    reviewed_at: datetime = Field(
        default_factory=_utcnow,
        sa_type=DateTime(timezone=True),
    )


class Quiz(GeneratedMaterialModel, table=True):
    __tablename__ = "quizzes"

    score: int | None = None
    completed_at: datetime | None = Field(
        default=None,
        sa_type=DateTime(timezone=True),
    )


class QuizQuestionData(SQLModel):
    question: str
    options: list[str] = Field(sa_type=ARRAY(String))
    answer: str
    explanation: str | None = None


class QuizQuestionList(SQLModel):
    questions: list[QuizQuestionData]


class QuizQuestion(DatabaseModel, QuizQuestionData, table=True):
    __tablename__ = "quiz_questions"

    quiz_id: UUID = Field(
        foreign_key="quizzes.id",
        ondelete="CASCADE",
        index=True,
    )
    position: int
    selected_option: str | None = None
    is_correct: bool | None = None