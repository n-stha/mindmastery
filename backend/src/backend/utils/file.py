
import codecs
import zipfile
from pathlib import Path
from typing import NamedTuple

import filetype
from fastapi import HTTPException

MB = 1024 * 1024
MAX_FILE_SIZE = 25 * MB
MAX_TOPIC_STORAGE = 500 * MB

CHUNK_SIZE = MB
HEADER_BYTES = 8192

OLE_MAGIC = bytes.fromhex("D0CF11E0A1B11AE1")
ZIP_MAGIC = b"PK\x03\x04"

DOCX_MIME = (
    "application/vnd.openxmlformats-officedocument"
    ".wordprocessingml.document"
)
XLSX_MIME = (
    "application/vnd.openxmlformats-officedocument"
    ".spreadsheetml.sheet"
)
PPTX_MIME = (
    "application/vnd.openxmlformats-officedocument"
    ".presentationml.presentation"
)


class FileSpec(NamedTuple):
    """Validation rules and canonical MIME type for an extension."""

    mime: str
    kind: str
    detected: frozenset[str] = frozenset()
    zip_dir: str = ""


ALLOWED_TYPES: dict[str, FileSpec] = {
    ".pdf": FileSpec("application/pdf", "signature", frozenset({"pdf"})),
    ".doc": FileSpec("application/msword", "ole"),
    ".docx": FileSpec(DOCX_MIME, "ooxml", zip_dir="word/"),
    ".txt": FileSpec("text/plain", "text"),
    ".md": FileSpec("text/markdown", "text"),
    ".rtf": FileSpec("application/rtf", "rtf"),

    ".ppt": FileSpec("application/vnd.ms-powerpoint", "ole"),
    ".pptx": FileSpec(PPTX_MIME, "ooxml", zip_dir="ppt/"),
    ".xls": FileSpec("application/vnd.ms-excel", "ole"),
    ".xlsx": FileSpec(XLSX_MIME, "ooxml", zip_dir="xl/"),
    ".csv": FileSpec("text/csv", "text"),

}


def format_mb(value: int) -> str:
    """Format a byte count as an integer number of MB."""
    return f"{value // MB} MB"


def storage_limit_error() -> HTTPException:
    """Build the standard topic-storage quota error."""
    return HTTPException(
        status_code=413,
        detail=(
            "Topic storage limit of "
            f"{format_mb(MAX_TOPIC_STORAGE)} would be exceeded"
        ),
    )


def require_on_disk(document) -> Path:
    """Return the document path or raise 404 when content is missing."""
    path = Path(document.path)

    if not path.is_file():
        raise HTTPException(
            status_code=404,
            detail="File content is missing",
        )

    return path

def validate_filename(filename: str | None) -> tuple[str, FileSpec]:
    if not filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is required",
        )

    filename = Path(filename.replace("\\", "/")).name

    if not filename or filename in {".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename",
        )

    extension = Path(filename).suffix.lower()
    spec = ALLOWED_TYPES.get(extension)

    if spec is None:
        raise HTTPException(
            status_code=415,
            detail="File type is not supported",
        )

    return filename, spec

def looks_like_text(header: bytes) -> bool:
    """Accept UTF-8 text without NUL bytes.

    An incomplete multibyte sequence at the end of the header is allowed
    because validation may inspect only the beginning of a larger file.
    """
    if b"\x00" in header:
        return False

    try:
        codecs.getincrementaldecoder("utf-8")().decode(header)
    except UnicodeDecodeError:
        return False

    return True


def header_matches(spec: FileSpec, header: bytes) -> bool:
    """Check whether the inspected bytes match the extension's rules."""
    if spec.kind == "ole":
        return header.startswith(OLE_MAGIC)

    if spec.kind == "ooxml":
        return header.startswith(ZIP_MAGIC)

    if spec.kind == "rtf":
        return header.startswith(b"{\\rtf")

    if spec.kind == "text":
        return looks_like_text(header)

    guess = filetype.guess(header)

    return guess is not None and guess.extension in spec.detected


def is_valid_ooxml(path: Path, zip_dir: str) -> bool:
    """Check OOXML archive structure without extracting its contents."""
    try:
        with zipfile.ZipFile(path) as archive:
            names = archive.namelist()
    except (zipfile.BadZipFile, OSError):
        return False

    return (
        "[Content_Types].xml" in names
        and any(name.startswith(zip_dir) for name in names)
    )
