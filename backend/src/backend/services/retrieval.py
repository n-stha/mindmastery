import asyncio
import logging
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select
from sqlalchemy import func
from backend.db.models import FileChunks, Files
from backend.services.embeddings import generate_query_embedding


logger = logging.getLogger(__name__)


async def search_topic_chunks(
    session: AsyncSession,
    topic_id: UUID,
    query: str,
    k: int = 5,
    max_distance: float = 0.6,
) -> list[dict]:
    """Vector search over a topic's file chunks."""
    query_vec = await asyncio.to_thread(generate_query_embedding, query)
    distance = FileChunks.embedding.cosine_distance(query_vec)

    stmt = (
        select(FileChunks, Files.filename, distance.label("distance"))
        .join(Files, Files.id == FileChunks.file_id)
        .where(Files.topic_id == topic_id)
        .order_by(distance)
        .limit(k)
    )

    result = await session.exec(stmt)
    hits = []
    for chunk, filename, dist in result.all():
        if dist > max_distance:
            continue
        hits.append(
            {
                "file_id": str(chunk.file_id),
                "filename": filename,
                "chunk_index": chunk.chunk_index,
                "content": chunk.content,
                "distance": float(dist),
            }
        )
    logger.info("retrieval topic=%s query=%r hits=%d", topic_id, query, len(hits))
    return hits

async def sample_topic_chunks(
    session: AsyncSession,
    topic_id: UUID,
    limit: int = 24,
) -> list[dict]:
    """Randomly sample file chunks from a topic."""
    stmt = (
        select(FileChunks, Files.filename)
        .join(Files, Files.id == FileChunks.file_id)
        .where(Files.topic_id == topic_id)
        .order_by(func.random())
        .limit(limit)
    )

    result = await session.exec(stmt)

    hits = [
        {
            "file_id": str(chunk.file_id),
            "filename": filename,
            "chunk_index": chunk.chunk_index,
            "content": chunk.content,
        }
        for chunk, filename in result.all()
    ]

    logger.info("sampling topic=%s chunks=%d", topic_id, len(hits))
    return hits