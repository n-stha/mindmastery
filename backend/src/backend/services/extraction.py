from pathlib import Path

from backend.config import get_settings
from backend.utils.logger import get_logger

logger = get_logger(__name__)
settings = get_settings()

class ExtractionError(Exception):
    """Errors during extraction of information from files"""

def _read_text_file(path: Path) -> str:
    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            return raw.decode(encoding)
        except UnicodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def _read_pdf(path: Path) -> str:
    from pypdf import PdfReader

    reader = PdfReader(str(path))
    if reader.is_encrypted:
        try:
            if not reader.decrypt(""):
                raise ExtractionError("This PDF is password protected.")
        except ExtractionError:
            raise
        except Exception as exc:
            raise ExtractionError("This PDF is password protected.") from exc

    pages = [(page.extract_text() or "") for page in reader.pages]
    return "\n\n".join(p for p in pages if p.strip())


def _read_docx(path: Path) -> str:
    from docx import Document

    doc = Document(str(path))
    parts = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts)


def _read_pptx(path: Path) -> str:
    from pptx import Presentation

    prs = Presentation(str(path))
    slides: list[str] = []
    for number, slide in enumerate(prs.slides, start=1):
        lines = [f"Slide {number}"]
        for shape in slide.shapes:
            if shape.has_text_frame and shape.text_frame.text.strip():
                lines.append(shape.text_frame.text.strip())
            if getattr(shape, "has_table", False) and shape.has_table:
                for row in shape.table.rows:
                    cells = [c.text.strip() for c in row.cells if c.text.strip()]
                    if cells:
                        lines.append(" | ".join(cells))
        if slide.has_notes_slide and slide.notes_slide.notes_text_frame is not None:
            notes = slide.notes_slide.notes_text_frame.text.strip()
            if notes:
                lines.append(f"Notes: {notes}")
        if len(lines) > 1:
            slides.append("\n".join(lines))
    return "\n\n".join(slides)


def _read_xlsx(path: Path) -> str:
    from openpyxl import load_workbook

    workbook = load_workbook(str(path), read_only=True, data_only=True)
    try:
        sheets: list[str] = []
        for sheet in workbook.worksheets:
            rows = []
            for row in sheet.iter_rows(values_only=True):
                cells = [str(c).strip() for c in row if c is not None and str(c).strip()]
                if cells:
                    rows.append(" | ".join(cells))
            if rows:
                sheets.append(f"Sheet: {sheet.title}\n" + "\n".join(rows))
        return "\n\n".join(sheets)
    finally:
        workbook.close()


_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
_PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

_READERS = {
    "application/pdf": _read_pdf,
    _DOCX: _read_docx,
    _PPTX: _read_pptx,
    _XLSX: _read_xlsx,
    "text/plain": _read_text_file,
    "text/markdown": _read_text_file,
    "text/csv": _read_text_file,
}


def extract_text(path: Path, mime_type: str) -> str:
    path = Path(path)
    reader = _READERS.get(mime_type)
    if reader is None:
        raise ExtractionError(f"Text extraction is not supported for {mime_type} files.")

    try:
        text = reader(path)
    except ExtractionError:
        raise
    except FileNotFoundError as exc:
        raise ExtractionError("The stored file could not be found.") from exc
    except Exception as exc:
        logger.warning("Extraction failed for %s: %s", path.name, exc)
        raise ExtractionError("The file could not be read. It may be corrupt.") from exc

    text = text.replace("\x00", "").strip()
    if not text:
        raise ExtractionError(
            "No readable text found (scanned or image-only files are not supported)."
        )

    limit = 3_000_000
    if len(text) > limit:
        logger.info("Truncating %s from %d to %d chars", path.name, len(text), limit)
        text = text[:limit]
    return text