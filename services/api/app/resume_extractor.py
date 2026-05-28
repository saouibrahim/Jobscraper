from io import BytesIO
from pathlib import Path


class ResumeExtractionError(Exception):
    pass


def extract_resume_text(file_name: str, content_type: str | None, content: bytes) -> str:
    suffix = Path(file_name).suffix.lower()
    normalized_type = (content_type or "").lower()

    if suffix in {".txt", ".md", ".csv"} or normalized_type.startswith("text/"):
        return _decode_text(content)
    if suffix == ".pdf" or normalized_type == "application/pdf":
        return _extract_pdf(content)
    if suffix == ".docx" or normalized_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return _extract_docx(content)
    if suffix == ".doc":
        raise ResumeExtractionError("Legacy .doc files are not supported yet. Please upload a PDF or DOCX file.")

    raise ResumeExtractionError("Unsupported CV format. Please upload a PDF, DOCX, TXT, or MD file.")


def _decode_text(content: bytes) -> str:
    for encoding in ("utf-8", "utf-16", "latin-1"):
        try:
            return content.decode(encoding).strip()
        except UnicodeDecodeError:
            continue
    raise ResumeExtractionError("Could not read this text file.")


def _extract_pdf(content: bytes) -> str:
    try:
        from pypdf import PdfReader

        reader = PdfReader(BytesIO(content))
        text = "\n".join(page.extract_text() or "" for page in reader.pages).strip()
    except Exception as exc:
        raise ResumeExtractionError("Could not extract text from this PDF.") from exc

    if not text:
        raise ResumeExtractionError("This PDF did not contain readable text. Try exporting it as text or DOCX.")
    return text


def _extract_docx(content: bytes) -> str:
    try:
        from docx import Document

        document = Document(BytesIO(content))
        text = "\n".join(paragraph.text for paragraph in document.paragraphs).strip()
    except Exception as exc:
        raise ResumeExtractionError("Could not extract text from this DOCX file.") from exc

    if not text:
        raise ResumeExtractionError("This DOCX did not contain readable text.")
    return text
