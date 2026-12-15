from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.database import get_session
from backend.schemas.chat import ChatRequest
from backend.services.chat import (
    list_messages,
    prepare_chat,
    send_message,
    stream_message,
)

router = APIRouter(prefix="/topics", tags=["chat"])


@router.get("/{public_id}/messages")
async def get_messages(public_id: UUID, session: AsyncSession = Depends(get_session)):
    """Stored messages for the topic's chat, oldest first."""
    return await list_messages(session, public_id)


@router.post("/{public_id}/chat")
async def create_chat_1(public_id: UUID, msg: ChatRequest, session: AsyncSession = Depends(get_session)):
    """Full response in one JSON payload."""
    return await send_message(session, public_id, msg.message)


@router.post("/{public_id}/chat/stream")
async def create_chat_2(public_id: UUID, msg: ChatRequest, session: AsyncSession = Depends(get_session)):
    """Server-sent events stream."""
    prep = await prepare_chat(session, public_id, msg.message)
    return StreamingResponse(
        stream_message(session, prep, msg.message),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )