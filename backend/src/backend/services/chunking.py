"""File-type-specific chunking built on LangChain loaders and splitters.

`chunk_text(filetype, file_path)` picks a strategy from the file's MIME type
(as stored in Files.filetype) and respects each format's natural structure
(pages, headings, slides, rows) before falling back to size-based splitting.

Dependencies:
    pip install langchain-text-splitters langchain-community pypdf unstructured \
        "unstructured[docx,pptx,xlsx]" striprtf
"""

import shutil
import tempfile
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from langchain_community.document_loaders import (
    CSVLoader,
    PyPDFLoader,
    TextLoader,
    UnstructuredExcelLoader,
    UnstructuredPowerPointLoader,
    UnstructuredRTFLoader,
    UnstructuredWordDocumentLoader,
)
from langchain_core.documents import Document
from langchain_text_splitters import (
    Language,
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)

from backend.utils.file import ALLOWED_TYPES

CHUNK_SIZE = 1000
CHUNK_OVERLAP = 150
MIN_CHUNK_CHARS = 20

MIME_TO_EXT: dict[str, str] = {spec.mime: ext for ext, spec in ALLOWED_TYPES.items()}


@dataclass(frozen=True)
class Chunk:
    index: int
    text: str
    metadata: dict = field(default_factory=dict, compare=False)



def _prose_splitter() -> RecursiveCharacterTextSplitter:
    return RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " ", ""],
    )


def _markdown_splitter() -> RecursiveCharacterTextSplitter:
    return RecursiveCharacterTextSplitter.from_language(
        Language.MARKDOWN, chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP
    )


def _table_splitter() -> RecursiveCharacterTextSplitter:
    return RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=0,
        separators=["\n\n", "\n", " | ", ", ", " ", ""],
    )



def _chunk_pdf(path: str) -> list[Document]:
    pages = PyPDFLoader(path).load()
    return _prose_splitter().split_documents(pages)


def _chunk_plain(path: str) -> list[Document]:
    docs = TextLoader(path, autodetect_encoding=True).load()
    return _prose_splitter().split_documents(docs)


def _chunk_markdown(path: str) -> list[Document]:
    text = Path(path).read_text(encoding="utf-8", errors="replace")
    header_splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=[("#", "h1"), ("##", "h2"), ("###", "h3")],
        strip_headers=False,
    )
    sections = header_splitter.split_text(text)
    return _markdown_splitter().split_documents(sections)


def _chunk_word(path: str) -> list[Document]:
    return UnstructuredWordDocumentLoader(
        path,
        mode="elements",
        chunking_strategy="by_title",
        max_characters=CHUNK_SIZE,
        new_after_n_chars=CHUNK_SIZE,
        overlap=CHUNK_OVERLAP,
    ).load()


def _chunk_rtf(path: str) -> list[Document]:
    docs = UnstructuredRTFLoader(path, mode="single").load()
    return _prose_splitter().split_documents(docs)


def _chunk_slides(path: str) -> list[Document]:
    return UnstructuredPowerPointLoader(
        path,
        mode="elements",
        chunking_strategy="by_title",
        max_characters=CHUNK_SIZE,
        new_after_n_chars=CHUNK_SIZE,
        overlap=CHUNK_OVERLAP,
    ).load()


def _chunk_spreadsheet(path: str) -> list[Document]:
    sheets = UnstructuredExcelLoader(path, mode="elements").load()
    return _table_splitter().split_documents(sheets)


def _chunk_csv(path: str) -> list[Document]:
    rows = CSVLoader(path, autodetect_encoding=True).load()
    chunks: list[Document] = []
    buf: list[str] = []
    size = 0
    for row in rows:
        text = row.page_content
        if buf and size + len(text) + 2 > CHUNK_SIZE:
            chunks.append(Document(page_content="\n\n".join(buf)))
            buf, size = [], 0
        buf.append(text)
        size += len(text) + 2
    if buf:
        chunks.append(Document(page_content="\n\n".join(buf)))
    return _table_splitter().split_documents(chunks)


STRATEGIES: dict[str, Callable[[str], list[Document]]] = {
    ".pdf": _chunk_pdf,
    ".doc": _chunk_word,
    ".docx": _chunk_word,
    ".txt": _chunk_plain,
    ".md": _chunk_markdown,
    ".rtf": _chunk_rtf,
    ".ppt": _chunk_slides,
    ".pptx": _chunk_slides,
    ".xls": _chunk_spreadsheet,
    ".xlsx": _chunk_spreadsheet,
    ".csv": _chunk_csv,
}



def _load_documents(strategy: Callable[[str], list[Document]], path: Path, ext: str) -> list[Document]:
    if path.suffix.lower() == ext:
        return strategy(str(path))
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp) / f"upload{ext}"
        shutil.copyfile(path, tmp_path)
        return strategy(str(tmp_path))


def chunk_text(filetype: str, file_path: str | Path) -> list[Chunk]:
    """Chunk a stored file by MIME type, dropping blanks and exact repeats.

    `filetype` is the canonical MIME type from Files.filetype.
    """
    mime = (filetype or "").split(";")[0].strip().lower()
    ext = MIME_TO_EXT.get(mime)
    if ext is None or ext not in STRATEGIES:
        raise ValueError(f"No chunking strategy for MIME type {mime!r}")

    docs = _load_documents(STRATEGIES[ext], Path(file_path), ext)

    chunks: list[Chunk] = []
    seen: set[str] = set()
    for doc in docs:
        text = doc.page_content.strip()
        if len(text) < MIN_CHUNK_CHARS or text in seen:
            continue
        seen.add(text)
        chunks.append(Chunk(index=len(chunks), text=text, metadata=dict(doc.metadata)))
    return chunks