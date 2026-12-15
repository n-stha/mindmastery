from hashlib import sha256
from pathlib import Path
from typing import Annotated
from uuid import uuid7

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from backend.db.database import get_session
from backend.db.models import Files, Topic
from backend.schemas.file import FileDeleteResponse, FileRead, FileResponse
from backend.services.file_processing import process_file
from backend.utils.file import (
    ALLOWED_TYPES,
    CHUNK_SIZE,
    HEADER_BYTES,
    MAX_FILE_SIZE,
    MAX_TOPIC_STORAGE,
    header_matches,
    is_valid_ooxml,
    require_on_disk,
    storage_limit_error,
    validate_filename,
)

router = APIRouter(prefix="/topics", tags=["files"])

FileUpload = Annotated[UploadFile, File()]
SessionDep = Annotated[AsyncSession, Depends(get_session)]


async def _get_topic(session: SessionDep, public_id: str) -> Topic | None:
    result = await session.exec(
        select(Topic).where(Topic.public_id == public_id)
    )
    return result.one_or_none()


async def _get_file(session: SessionDep, public_id: str, file_id: str) -> Files:
    result = await session.exec(
        select(Files)
        .join(Topic, Files.topic_id == Topic.id)
        .where(
            Topic.public_id == public_id,
            Files.id == file_id,
        )
    )
    if result is None:
        raise HTTPException(status_code=404, detail="File not found")

    return result.one_or_none()


@router.post("/{public_id}/files", response_model=FileRead, status_code=201)
async def upload_file(
    public_id: str,
    file: FileUpload,
    session: SessionDep,
    bg_task: BackgroundTasks
):
    topic = await _get_topic(session, public_id)
    filename, spec = validate_filename(file.filename)
    filepath = Path("uploads") / uuid7().hex
    filepath.parent.mkdir(parents=True, exist_ok=True)
    size = 0
    header = bytearray()
    hash_digest = sha256()

    try:
        with filepath.open("wb") as output:
            while chunk := await file.read(CHUNK_SIZE):
                size += len(chunk)

                if size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="File exceeds the 25 MB limit.",
                    )

                if len(header) < HEADER_BYTES:
                    remaining = HEADER_BYTES - len(header)
                    header.extend(chunk[:remaining])

                output.write(chunk)
                hash_digest.update(chunk)

        if not header_matches(spec, bytes(header)):
            raise HTTPException(
                status_code=415,
                detail="File content does not match its extension.",
            )

        if spec.kind == "ooxml" and not is_valid_ooxml(
            filepath, spec.zip_dir
        ):
            raise HTTPException(
                status_code=415,
                detail="Invalid Office document.",
            )
        
        filehash = hash_digest.hexdigest()

        record = Files(
            topic_id=topic.id,
            filename=filename,
            path=str(filepath),
            filetype=spec.mime,
            size=size,
            sha256 = filehash
        )

        session.add(record)
        await session.commit()
        await session.refresh(record)

        bg_task.add_task(process_file, record.id, record.path, record.filetype)

        return record

    except Exception:
        await session.rollback()
        filepath.unlink(missing_ok=True)
        raise

    finally:
        await file.close()


@router.get("/{public_id}/files", response_model=list[FileRead])
async def get_file_list(
    public_id: str,
    session: SessionDep,
):
    topic = await _get_topic(session, public_id)

    result = await session.exec(
        select(Files)
        .where(Files.topic_id == topic.id)
        .order_by(Files.uploaded_at.desc())
    )

    return result.all()


@router.get(
    "/{public_id}/files/{file_id}/view",
    response_class=FileResponse,
)
async def view_file(
    public_id: str,
    file_id: str,
    session: SessionDep,
):
    document = await _get_file(session, public_id, file_id)
    filepath = require_on_disk(document)

    return FileResponse(
        path=filepath,
        media_type=document.filetype,
        headers={"Content-Disposition": "inline"},
    )


@router.get("/{public_id}/files/{file_id}",response_model=FileRead)
async def get_file(
    public_id: str,
    file_id: str,
    session: SessionDep,
):
    return await _get_file(session, public_id, file_id)


@router.get(
    "/{public_id}/files/{file_id}/download",
    response_class=FileResponse,
)
async def download_file(
    public_id: str,
    file_id: str,
    session: SessionDep,
):
    record = await _get_file(session, public_id, file_id)
    filepath = require_on_disk(record)

    return FileResponse(
        path=filepath,
        filename=record.filename,
        media_type=record.filetype,
    )



@router.delete("/{public_id}/files/{file_id}", response_model=FileDeleteResponse)
async def delete_file(
    public_id: str,
    file_id: str,
    session: SessionDep,
):
    record = await _get_file(session, public_id, file_id)

    filepath = Path(record.path)

    await session.delete(record)
    await session.commit()

    filepath.unlink(missing_ok=True)

    return FileDeleteResponse(detail="File deleted")