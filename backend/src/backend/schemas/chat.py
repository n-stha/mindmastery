from pydantic import BaseModel, Field
from uuid import UUID


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    chat_id: UUID | None = None


class ChatResponse(BaseModel):
    response: str
