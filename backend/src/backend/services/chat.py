import json
import logging
from dataclasses import dataclass
from uuid import UUID

import groq
from fastapi import HTTPException
from langchain_core.messages import AIMessageChunk
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from backend.db.models import Chat, Message, MessageRole, Topic

from .llm_client import build_agent

HISTORY_LIMIT = 10

logger = logging.getLogger(__name__)


class EmptyReplyError(Exception):
    """The model finished without producing any text."""


def classify_error(exc: Exception) -> tuple[str, int]:
    """Map an exception to a client-facing error code and HTTP status."""
    if isinstance(exc, groq.RateLimitError):
        return "rate_limited", 429
    if isinstance(exc, (groq.AuthenticationError, groq.PermissionDeniedError)):
        return "llm_auth", 502
    if isinstance(exc, groq.APITimeoutError):
        return "llm_timeout", 504
    if isinstance(exc, groq.APIConnectionError):
        return "llm_unavailable", 503
    if isinstance(exc, groq.BadRequestError):
        return "llm_rejected", 502
    if isinstance(exc, groq.APIStatusError):
        return "llm_error", 502
    if isinstance(exc, EmptyReplyError):
        return "empty_response", 502
    if isinstance(exc, SQLAlchemyError):
        return "database", 500
    return "internal", 500


@dataclass
class PreparedChat:
    topic_id: UUID
    chat_id: UUID
    history: list[tuple[str, str]]


async def _get_topic(session: AsyncSession, public_id: UUID) -> Topic:
    topic = (await session.scalars(select(Topic).where(Topic.public_id == public_id))).first()
    if topic is None:
        raise HTTPException(404, "Topic not found")
    return topic


async def _get_chat(session: AsyncSession, topic_id: UUID) -> Chat | None:
    return (
        await session.scalars(
            select(Chat).where(Chat.topic_id == topic_id).order_by(Chat.created_at).limit(1)
        )
    ).first()


async def _save_message(session: AsyncSession, chat_id: UUID, role: MessageRole, content: str, sources: dict) -> None:
    session.add(Message(chat_id=chat_id, role=role, content=content, sources=sources))
    await session.commit()


async def prepare_chat(session: AsyncSession, public_id: UUID, message: str) -> PreparedChat:
    """Get or create the topic's chat, load history, then store the user message."""
    topic = await _get_topic(session, public_id)
    topic_id = topic.id

    chat = await _get_chat(session, topic_id)
    if chat is None:
        chat = Chat(title=message[:60], topic_id=topic_id)
        session.add(chat)
        await session.commit()
        await session.refresh(chat)
    chat_id = chat.id

    rows = (
        await session.scalars(
            select(Message)
            .where(Message.chat_id == chat_id, Message.role != MessageRole.SYSTEM)
            .order_by(Message.created_at.desc())
            .limit(HISTORY_LIMIT)
        )
    ).all()
    history = [(m.role.value, m.content) for m in reversed(rows)]

    await _save_message(session, chat_id, MessageRole.USER, message, {"chunks": []})
    return PreparedChat(topic_id=topic_id, chat_id=chat_id, history=history)


async def list_messages(session: AsyncSession, public_id: UUID) -> list[dict]:
    """List the topic's stored messages, oldest first."""
    topic = await _get_topic(session, public_id)
    chat = await _get_chat(session, topic.id)
    if chat is None:
        return []
    chat_id = chat.id

    rows = (
        await session.scalars(
            select(Message)
            .where(Message.chat_id == chat_id, Message.role != MessageRole.SYSTEM)
            .order_by(Message.created_at, Message.id)
        )
    ).all()
    return [
        {
            "id": m.id,
            "role": m.role.value,
            "content": m.content,
            "sources": (m.sources or {}).get("chunks", []),
        }
        for m in rows
    ]


def _unique_sources(sources: list[dict]) -> dict:
    seen, out = set(), []
    for s in sources:
        key = (s["file_id"], s["chunk_index"])
        if key not in seen:
            seen.add(key)
            out.append(s)
    return {"chunks": out}


def _agent_input(prep: PreparedChat, message: str) -> dict:
    return {"messages": [*prep.history, ("user", message)]}


async def send_message(session: AsyncSession, public_id: UUID, message: str) -> dict:
    """Return the full reply in one payload."""
    prep = await prepare_chat(session, public_id, message)

    sources: list[dict] = []
    try:
        agent = build_agent(prep.topic_id, session, sources)
        result = await agent.ainvoke(_agent_input(prep, message))
        reply = result["messages"][-1].content
        if not isinstance(reply, str) or not reply.strip():
            raise EmptyReplyError()

        src = _unique_sources(sources)
        await _save_message(session, prep.chat_id, MessageRole.ASSISTANT, reply, src)
    except Exception as exc:
        logger.exception("send_message failed (topic=%s chat=%s)", prep.topic_id, prep.chat_id)
        code, status = classify_error(exc)
        raise HTTPException(
            status, detail={"code": code, "message": f"{type(exc).__name__}: {exc}"}
        ) from exc

    logger.info("send_message ok (chat=%s reply_chars=%d sources=%d)", prep.chat_id, len(reply), len(src["chunks"]))
    return {"message": reply, "sources": src["chunks"]}


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, default=str)}\n\n"


async def stream_message(session: AsyncSession, prep: PreparedChat, message: str):
    """Yield SSE events for the reply."""
    parts: list[str] = []
    sources: list[dict] = []
    try:
        agent = build_agent(prep.topic_id, session, sources)
        async for chunk, meta in agent.astream(_agent_input(prep, message), stream_mode="messages"):
            if (
                meta.get("langgraph_node") == "model"
                and isinstance(chunk, AIMessageChunk)
                and isinstance(chunk.content, str)
                and chunk.content
            ):
                parts.append(chunk.content)
                yield _sse("token", {"text": chunk.content})

        if not "".join(parts).strip():
            raise EmptyReplyError()

        src = _unique_sources(sources)
        await _save_message(session, prep.chat_id, MessageRole.ASSISTANT, "".join(parts), src)
    except Exception as e:
        logger.exception("stream_message failed (topic=%s chat=%s)", prep.topic_id, prep.chat_id)
        code, _ = classify_error(e)
        yield _sse("error", {"code": code, "detail": f"{type(e).__name__}: {e}"})
        return

    logger.info("stream_message ok (chat=%s reply_chars=%d sources=%d)", prep.chat_id, sum(map(len, parts)), len(src["chunks"]))
    yield _sse("done", {"sources": src["chunks"]})