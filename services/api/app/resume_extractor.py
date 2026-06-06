from io import BytesIO
from pathlib import Path
import re
from zipfile import BadZipFile, ZipFile


class ResumeExtractionError(Exception):
    pass


def extract_resume_text(file_name: str, content_type: str | None, content: bytes) -> str:
    suffix = Path(file_name).suffix.lower()
    normalized_type = (content_type or "").lower()
    _validate_resume_upload(file_name, normalized_type, content)

    if suffix == ".pdf" or normalized_type == "application/pdf":
        return _extract_pdf(content)
    if suffix == ".docx" or normalized_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return _extract_docx(content)
    if suffix == ".doc":
        raise ResumeExtractionError("Legacy .doc files cannot be safely scanned. Please upload a PDF or DOCX file.")

    raise ResumeExtractionError("Unsupported CV format. Please upload a PDF or DOCX file.")


def looks_like_resume(text: str) -> bool:
    normalized = text.lower()
    if len(normalized.split()) < 80:
        return False
    markers = [
        "experience",
        "employment",
        "work history",
        "education",
        "skills",
        "projects",
        "certifications",
        "linkedin",
        "github",
        "resume",
        "curriculum vitae",
        "professional summary",
    ]
    marker_hits = sum(1 for marker in markers if marker in normalized)
    contact_signal = bool(re.search(r"[\w.\-+]+@[\w.\-]+\.\w+", normalized)) or "linkedin" in normalized
    role_signal = any(token in normalized for token in ["engineer", "developer", "analyst", "manager", "designer", "consultant", "scientist"])
    return marker_hits >= 2 and (contact_signal or role_signal)


def _validate_resume_upload(file_name: str, content_type: str, content: bytes) -> None:
    suffix = Path(file_name).suffix.lower()
    if len(content) > 8 * 1024 * 1024:
        raise ResumeExtractionError("CV file is too large. Please upload a PDF or DOCX under 8 MB.")
    if suffix == ".pdf" or content_type == "application/pdf":
        _scan_pdf(content)
        return
    if suffix == ".docx" or content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        _scan_docx(content)
        return
    raise ResumeExtractionError("Unsupported CV format. Please upload a PDF or DOCX file.")


def _scan_pdf(content: bytes) -> None:
    if not content.startswith(b"%PDF"):
        raise ResumeExtractionError("This file does not look like a valid PDF.")

    try:
        from pypdf import PdfReader

        reader = PdfReader(BytesIO(content), strict=False)
        if getattr(reader, "is_encrypted", False):
            raise ResumeExtractionError("Encrypted PDFs cannot be analyzed.")
        if _pdf_contains_active_content(reader):
            raise ResumeExtractionError("This PDF contains executable actions and cannot be analyzed safely.")
    except ResumeExtractionError:
        raise
    except Exception as exc:
        raise ResumeExtractionError("This file does not look like a valid PDF.") from exc


def _pdf_contains_active_content(reader) -> bool:
    root = _resolve_pdf_object(reader.trailer.get("/Root"))
    if not isinstance(root, dict):
        return True

    names = _resolve_pdf_object(root.get("/Names"))
    if isinstance(names, dict) and "/JavaScript" in names:
        return True

    if _unsafe_pdf_action(root.get("/OpenAction")) or _unsafe_pdf_action(root.get("/AA")):
        return True

    for page in reader.pages:
        if _unsafe_pdf_action(page.get("/AA")):
            return True
        annotations = _resolve_pdf_object(page.get("/Annots")) or []
        for annotation in annotations:
            annotation_object = _resolve_pdf_object(annotation)
            if not isinstance(annotation_object, dict):
                continue
            if annotation_object.get("/Subtype") == "/RichMedia":
                return True
            if _unsafe_pdf_action(annotation_object.get("/A")) or _unsafe_pdf_action(annotation_object.get("/AA")):
                return True
    return False


def _unsafe_pdf_action(value, depth: int = 0) -> bool:
    if value is None or depth > 8:
        return False
    resolved = _resolve_pdf_object(value)
    if isinstance(resolved, dict):
        action_type = str(resolved.get("/S") or "")
        if action_type in {"/JavaScript", "/Launch", "/SubmitForm", "/ImportData", "/Rendition"}:
            return True
        return any(_unsafe_pdf_action(item, depth + 1) for item in resolved.values())
    if isinstance(resolved, (list, tuple)):
        return any(_unsafe_pdf_action(item, depth + 1) for item in resolved)
    return False


def _resolve_pdf_object(value):
    if hasattr(value, "get_object"):
        return value.get_object()
    return value


def _scan_docx(content: bytes) -> None:
    try:
        with ZipFile(BytesIO(content)) as archive:
            names = {name.lower() for name in archive.namelist()}
            if any(name.endswith("vbaproject.bin") or "vba" in name for name in names):
                raise ResumeExtractionError("This Word document contains macro content and cannot be analyzed safely.")
            relationship_files = [name for name in archive.namelist() if name.lower().endswith(".rels")]
            for name in relationship_files:
                data = archive.read(name)[:1_000_000].decode("utf-8", errors="ignore").lower()
                if 'targetmode="external"' in data:
                    raise ResumeExtractionError("This Word document contains external document links and cannot be analyzed safely.")
    except BadZipFile as exc:
        raise ResumeExtractionError("This file does not look like a valid DOCX document.") from exc


def _extract_pdf(content: bytes) -> str:
    candidates: list[str] = []
    try:
        from pypdf import PdfReader

        reader = PdfReader(BytesIO(content))
        if getattr(reader, "is_encrypted", False):
            raise ResumeExtractionError("Encrypted PDFs cannot be analyzed.")
        for extraction_mode in ("layout", None):
            try:
                text = "\n".join(
                    (
                        page.extract_text(extraction_mode=extraction_mode)
                        if extraction_mode
                        else page.extract_text()
                    )
                    or ""
                    for page in reader.pages
                ).strip()
                if text:
                    candidates.append(text)
            except (TypeError, ValueError):
                continue
    except ResumeExtractionError:
        raise
    except Exception as exc:
        raise ResumeExtractionError("Could not extract text from this PDF.") from exc

    try:
        import fitz

        with fitz.open(stream=content, filetype="pdf") as document:
            pymupdf_text = "\n".join(page.get_text("text", sort=True) for page in document).strip()
            if pymupdf_text:
                candidates.append(pymupdf_text)
    except Exception:
        pass

    text = max(candidates, key=_text_quality, default="")
    if not text:
        raise ResumeExtractionError(
            "This PDF did not contain readable text. Export it from Canva with selectable text, or upload a DOCX file."
        )
    return text


def _text_quality(text: str) -> tuple[int, int, int]:
    words = re.findall(r"[A-Za-zÀ-ÖØ-öø-ÿ0-9][\wÀ-ÖØ-öø-ÿ.+#/-]*", text)
    resume_markers = sum(
        marker in text.lower()
        for marker in ("experience", "education", "skills", "projects", "employment", "certifications")
    )
    readable_lines = sum(1 for line in text.splitlines() if len(line.strip()) >= 3)
    return resume_markers, len(words), readable_lines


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
