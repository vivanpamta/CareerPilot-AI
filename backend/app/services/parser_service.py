"""Resume upload validation and text extraction for PDF and DOCX files."""

import io
import re
from dataclasses import dataclass
from pathlib import Path
import docx
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader
from pypdf.errors import PdfReadError

from app.config import settings

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
MIN_READABLE_CHARS = 40
MAX_EXTRACTED_CHARS = 25000


@dataclass
class ParsedResume:
    """Validated and extracted resume payload ready for AI analysis."""

    filename: str
    file_type: str
    file_size_bytes: int
    extracted_text: str


def _normalize_text(raw_text: str) -> str:
    """Collapse excessive whitespace while preserving readable line breaks."""
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in raw_text.splitlines()]
    cleaned = "\n".join(line for line in lines if line)
    if len(cleaned) > MAX_EXTRACTED_CHARS:
        return cleaned[:MAX_EXTRACTED_CHARS]
    return cleaned


def _extract_pdf_text(raw_bytes: bytes) -> str:
    """Extract text from a text-based PDF in memory."""
    if not raw_bytes.lstrip().startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file does not appear to be a valid PDF document.",
        )

    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
        if reader.is_encrypted:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="This PDF is encrypted or password-protected. Please upload an unlocked PDF or DOCX file.",
            )
        pages_text = [page.extract_text() or "" for page in reader.pages]
    except HTTPException:
        raise
    except (PdfReadError, Exception) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not read the uploaded PDF file. Please verify it is not corrupted.",
        ) from exc

    return _normalize_text("\n".join(pages_text))


def _extract_docx_text(raw_bytes: bytes) -> str:
    """Extract text from paragraphs and tables inside a DOCX file in memory."""
    if not raw_bytes.startswith(b"PK"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file does not appear to be a valid DOCX document.",
        )

    try:
        document = docx.Document(io.BytesIO(raw_bytes))
        parts: list[str] = [p.text for p in document.paragraphs if p.text.strip()]
        for table in document.tables:
            for row in table.rows:
                row_values = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_values:
                    parts.append(" | ".join(dict.fromkeys(row_values)))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not read the uploaded DOCX file. Please verify it is not corrupted.",
        ) from exc

    return _normalize_text("\n".join(parts))


async def parse_uploaded_resume(upload: UploadFile) -> ParsedResume:
    """Validate an uploaded PDF/DOCX file and extract its readable text."""
    raw_filename = Path(upload.filename or "").name.strip()
    if not raw_filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A resume file with a valid filename is required.",
        )

    extension = Path(raw_filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Please upload a PDF or DOCX resume.",
        )

    max_bytes = settings.max_resume_file_size_bytes
    raw_bytes = await upload.read(max_bytes + 1)
    await upload.close()

    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty. Please select a valid resume.",
        )

    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="File size exceeds the 5 MB upload limit.",
        )

    file_type = extension.lstrip(".")
    extracted_text = (
        _extract_pdf_text(raw_bytes)
        if file_type == "pdf"
        else _extract_docx_text(raw_bytes)
    )

    non_whitespace_count = len(re.sub(r"\s+", "", extracted_text))
    if non_whitespace_count < MIN_READABLE_CHARS:
        if file_type == "pdf":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    "No readable text could be extracted from this PDF. "
                    "It appears to be scanned or image-based. Please upload a text-based PDF or DOCX file."
                ),
            )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="The uploaded document does not contain enough readable resume text to analyze.",
        )

    return ParsedResume(
        filename=raw_filename[:255],
        file_type=file_type,
        file_size_bytes=len(raw_bytes),
        extracted_text=extracted_text,
    )
