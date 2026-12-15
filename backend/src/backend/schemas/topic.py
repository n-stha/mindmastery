from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TopicRequest(BaseModel):
    name: str = Field(min_length=1)


class TopicResponse(BaseModel):
    name: str
    public_id: UUID

    model_config = ConfigDict(from_attributes=True)
