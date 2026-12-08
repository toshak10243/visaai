"""Internal bounded OCR; no authenticity or visa decisions."""
import io
import secrets
import threading
from fastapi import APIRouter, UploadFile, File, Header, HTTPException
from PIL import Image
from app.core.config import settings

router = APIRouter()
_lock = threading.Lock()
_engine = None
MAX_BYTES = 10 * 1024 * 1024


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
