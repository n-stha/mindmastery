from datetime import datetime
from uuid import UUID

from fastapi.responses import FileResponse
from pydantic import BaseModel, Field


class FileRead(BaseModel):
    id: UUID
    filename: str
    filetype: str
    size: int
    uploaded_at: datetime

class FileDeleteResponse(BaseModel):
    detail: str

