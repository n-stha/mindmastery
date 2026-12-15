import asyncio
from uuid import UUID

from sqlmodel.ext.asyncio.session import AsyncSession

from backend.db.database import engine
from backend.db.models import FileChunks, Files, FileStatus

from .chunking import Chunk, chunk_text
from .embeddings import generate_embeddings
from .extraction import extract_text


class FileProcessingError(Exception):
    """Errors for file processing"""


async def update_file_status(
    session: AsyncSession,
    file_id: UUID,
    status: FileStatus,
    error_message: str | None = None,
) -> None:
    file = await session.get(Files, file_id)
    if not file:
        raise FileProcessingError(f"File {file_id} not found")

    file.status = status
    file.error_message = error_message
    session.add(file)
    await session.commit()


def build_chunk_records(
    file_id: UUID,
    chunks: list[Chunk],
    embeddings: list[list[float]],
) -> list[FileChunks]:
    return [
        FileChunks(
            file_id=file_id,
            chunk_index=chunk.index,
            content=chunk.text,
            embedding=embedding,
        )
        for chunk, embedding in zip(chunks, embeddings, strict=True)
    ]


async def process_file(file_id: UUID, file_path: str, filetype: str) -> None:
    try:
        async with AsyncSession(engine) as session:
            await update_file_status(session, file_id, FileStatus.PROCESSING)

            text = await asyncio.to_thread(extract_text, file_path, filetype)
            if not text.strip():
                raise FileProcessingError("No text extracted from file")

            chunks = await asyncio.to_thread(
                chunk_text, filetype, file_path
            )
            if not chunks:
                raise FileProcessingError("No chunks generated")

            embeddings = await asyncio.to_thread(generate_embeddings, [c.text for c in chunks])
            if len(chunks) != len(embeddings):
                raise FileProcessingError("Embedding count mismatch")

            session.add_all(build_chunk_records(file_id, chunks, embeddings))

            file = await session.get(Files, file_id)
            if not file:
                raise FileProcessingError(f"File {file_id} not found")
            file.status = FileStatus.COMPLETED
            file.error_message = None
            session.add(file)

            await session.commit()

    except Exception as e:
        async with AsyncSession(engine) as err_session:
            await update_file_status(
                err_session, file_id, FileStatus.FAILED, error_message=str(e)
            )
        raise