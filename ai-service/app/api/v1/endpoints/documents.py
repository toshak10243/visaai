"""Internal bounded OCR; no authenticity or visa decisions."""
import io
import secrets
import threading
import zipfile
import re
from pathlib import PurePosixPath
from xml.etree import ElementTree
from fastapi import APIRouter, UploadFile, File, Header, HTTPException
from PIL import Image
from app.core.config import settings

router = APIRouter()
_lock = threading.Lock()
_engine = None
_inspect_lock = threading.BoundedSemaphore(2)
MAX_BYTES = 10 * 1024 * 1024


def inspect_docx(data: bytes):
    max_expanded = 50 * 1024 * 1024
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        if not 1 <= len(entries) <= 1000 or len({e.filename for e in entries}) != len(entries):
            raise ValueError("Archive entry limit or duplicate")
        total = 0
        required = {"[Content_Types].xml", "_rels/.rels", "word/document.xml"}
        if not required.issubset({e.filename for e in entries}):
            raise ValueError("Not a DOCX package")
        for entry in entries:
            name = entry.filename
            parts = PurePosixPath(name).parts
            if "\\" in name or name.startswith("/") or ":" in name or ".." in parts or entry.flag_bits & 1 or ((entry.external_attr >> 16) & 0o170000) == 0o120000:
                raise ValueError("Unsafe archive entry")
            if any(token in name.lower() for token in ("vbaproject", "activex", "embeddings/", ".exe", ".js", ".html")):
                raise ValueError("Active Office content")
            total += entry.file_size
            if total > max_expanded or entry.file_size > 10 * 1024 * 1024 or entry.file_size > max(1, entry.compress_size) * 1000:
                raise ValueError("Archive expansion limit")
            body = archive.read(entry)
            if name.endswith((".xml", ".rels")):
                if b"<!DOCTYPE" in body.upper() or b"<!ENTITY" in body.upper() or re.search(rb'TargetMode\s*=\s*[\'"]External', body, re.I):
                    raise ValueError("External or unsafe XML content")
                ElementTree.fromstring(body)
            if name == "[Content_Types].xml" and b"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml" not in body:
                raise ValueError("Unsupported Office document")
            if name == "word/document.xml":
                root = ElementTree.fromstring(body)
                if root.tag != "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}document":
                    raise ValueError("Invalid Word document root")
    return {"mime": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "pageCount": 1, "pageCountKind": "package-not-pagination"}


def inspect_document_bytes(data: bytes, vault: bool = False):
    """Bounded structural parsing only; not malware detection or authenticity."""
    if not data or len(data) > (25 * 1024 * 1024 if vault else MAX_BYTES):
        raise ValueError("File size limit")
    if vault and data.startswith(b"PK\x03\x04"):
        return inspect_docx(data)
    if data.startswith(b"%PDF-"):
        if vault and (not data.rstrip(b"\r\n \t").endswith(b"%%EOF") or re.search(rb"/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA)\b", data)):
            raise ValueError("Invalid PDF or unsupported active content")
        import pypdfium2 as pdfium
        pdf = pdfium.PdfDocument(data)
        try:
            count = len(pdf)
            if not 1 <= count <= (50 if vault else 5):
                raise ValueError("PDF page limit")
            for page in pdf:
                try:
                    width, height = page.get_size()
                    if width <= 0 or height <= 0 or (vault and (width > 20000 or height > 20000)):
                        raise ValueError("Invalid PDF page")
                finally:
                    page.close()
            return {"mime": "application/pdf", "pageCount": count}
        finally:
            pdf.close()
    with Image.open(io.BytesIO(data)) as image:
        if image.format not in ("PNG", "JPEG") or image.width * image.height > 20_000_000:
            raise ValueError("Unsupported image")
        if vault:
            if getattr(image, "n_frames", 1) != 1:
                raise ValueError("Animated image")
            if image.format == "JPEG" and not data.endswith(b"\xff\xd9"):
                raise ValueError("Trailing or incomplete JPEG content")
            if image.format == "PNG" and data[-12:] != b"\x00\x00\x00\x00IEND\xaeB`\x82":
                raise ValueError("Trailing or incomplete PNG content")
        image.load()
        return {"mime": "image/png" if image.format == "PNG" else "image/jpeg", "pageCount": 1}


@router.post("/inspect")
def inspect_document(file: UploadFile = File(...), x_service_key: str = Header(default=""), mode: str = "legacy"):
    expected = settings.OCR_SERVICE_KEY or ""
    if not expected or not secrets.compare_digest(expected, x_service_key):
        raise HTTPException(403, "Internal OCR authentication required")
    if mode not in ("legacy", "vault"):
        raise HTTPException(422, "Invalid inspection mode")
    data = file.file.read((25 * 1024 * 1024 if mode == "vault" else MAX_BYTES) + 1)
    if not _inspect_lock.acquire(blocking=False):
        raise HTTPException(429, "File inspection busy; retry shortly")
    try:
        return inspect_document_bytes(data, vault=mode == "vault")
    except ImportError:
        raise HTTPException(503, "File inspection dependencies unavailable")
    except Exception:
        raise HTTPException(422, "Use a readable unencrypted PDF of 1-5 pages or a valid JPG/PNG under 20 megapixels")
    finally:
        _inspect_lock.release()


def extract(data: bytes):
    import pypdfium2 as pdfium
    global _engine
    pages = []
    pdf = None
    try:
        if data.startswith(b"%PDF-"):
            pdf = pdfium.PdfDocument(data)
            if not 1 <= len(pdf) <= 5:
                raise ValueError("Upload 1-5 pages")
            for page in pdf:
                width, height = page.get_size()
                pages.append(page.render(scale=min(2.5, 2400 / max(width, height))).to_pil().copy())
                page.close()
        else:
            image = Image.open(io.BytesIO(data))
            if image.format not in ("PNG", "JPEG") or image.width * image.height > 20_000_000:
                raise ValueError("Unsupported image or over 20 megapixels")
            image.load()
            image.thumbnail((2400, 2400))
            pages.append(image.convert("RGB"))
        if _engine is None:
            from rapidocr import RapidOCR
            _engine = RapidOCR()
        output = []
        for number, image in enumerate(pages, 1):
            import numpy as np
            result = _engine(np.array(image.convert("RGB")))
            lines = [{"text": text, "confidence": round(float(score), 4)}
                     for text, score in zip(result.txts or (), result.scores or ())]
            output.append({"page": number, "lines": lines})
        text = "\n".join(line["text"] for page in output for line in page["lines"])
        return {"provider": "rapidocr-local", "pages": output, "pageCount": len(output),
                "rawText": text[:60000], "requiresHumanReview": True, "authenticityVerified": False}
    finally:
        for image in pages:
            image.close()
        if pdf is not None:
            pdf.close()


@router.post("/extract")
def extract_document(file: UploadFile = File(...), x_service_key: str = Header(default="")):
    expected = settings.OCR_SERVICE_KEY or ""
    if not expected or not secrets.compare_digest(expected, x_service_key):
        raise HTTPException(403, "Internal OCR authentication required")
    data = file.file.read(MAX_BYTES + 1)
    if not data or len(data) > MAX_BYTES:
        raise HTTPException(413, "Document must be 1 byte to 10 MB")
    if not _lock.acquire(blocking=False):
        raise HTTPException(429, "OCR busy; retry shortly")
    try:
        return extract(data)
    except ImportError:
        raise HTTPException(503, "OCR dependencies unavailable")
    except Exception:
        raise HTTPException(422, "Cannot read file. Use an unencrypted PDF of 1-5 pages or clear JPG/PNG")
    finally:
        _lock.release()


@router.post("/verify")
def obsolete_verify():
    raise HTTPException(410, "Metadata-only verification removed; upload a document for extraction and review")

# Phase 4 reuses this authenticated document service; legacy endpoints remain compatible.
from app.document_intelligence.transport import register
register(router)
