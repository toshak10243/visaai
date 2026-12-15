"""Persistent CPU worker, one active request; parent timeout terminates a stuck child."""

import asyncio
import tempfile
from pathlib import Path
import json
import multiprocessing
import queue
import secrets
import threading
import time
from concurrent.futures import ProcessPoolExecutor
from concurrent.futures.process import BrokenProcessPool
from fastapi import UploadFile, File, Header, Form, HTTPException
from fastapi.responses import StreamingResponse, Response
from app.core.config import settings
from .engines import readiness
from .worker_limits import install_worker_limits

_slot = threading.BoundedSemaphore(1)
_pool = None
_manager = None
_worker_model_initialized = False


def terminate_pool(pool):
    """3.14 public API; owned-child fallback for the isolated 3.13 runtime."""
    if hasattr(pool, 'terminate_workers'):
        pool.terminate_workers()
        return
    processes = list((getattr(pool, '_processes', None) or {}).values())
    for process in processes:
        if process.is_alive():
            process.terminate()
    for process in processes:
        process.join(timeout=1)
        if process.is_alive():
            process.kill()
            process.join(timeout=1)
        if process.is_alive():
            raise RuntimeError('Owned OCR child could not be terminated')
    pool.shutdown(wait=False, cancel_futures=True)


def run_job(data, selected, events):
    from .pipeline import analyze

    return analyze(
        data,
        selected,
        lambda stage, page, total: events.put(
            {"event": "progress", "stage": stage, "page": page, "total": total}
        ),
    )


def render_page_job(data, number):
    import io, math
    import pypdfium2 as pdfium
    from app.api.v1.endpoints.documents import inspect_document_bytes
    metadata = inspect_document_bytes(data, vault=True)
    if data.startswith(b'PK'):
        from docx import Document
        from PIL import Image, ImageOps
        from .docx_images import embedded_images
        items,_=embedded_images(Document(io.BytesIO(data)),min(8,settings.OCR_MAX_PAGES-1),settings.OCR_MAX_RENDER_PIXELS)
        if not 2 <= number <= len(items)+1:
            raise ValueError('DOCX logical image number required; text blocks are not rendered pages')
        with Image.open(io.BytesIO(items[number-2]['bytes'])) as original:
            image=ImageOps.exif_transpose(original).convert('RGB')
            try:
                image.thumbnail((1800,1800))
                output=io.BytesIO();image.save(output,format='PNG')
                if output.tell()>8388608:raise ValueError('Preview byte limit')
                return output.getvalue()
            finally:image.close()
    if not data.startswith(b'%PDF') or not 1 <= number <= min(50, metadata.get('pageCount', 0)):
        raise ValueError('Supported PDF page required')
    document = pdfium.PdfDocument(data)
    try:
        page = document[number - 1]
        try:
            width, height = page.get_size()
            if not math.isfinite(width) or not math.isfinite(height) or width <= 0 or height <= 0:
                raise ValueError('Invalid PDF page')
            scale = min(1.5, math.sqrt(settings.OCR_MAX_RENDER_PIXELS / (width * height)))
            for _ in range(32):
                if math.ceil(width*scale)*math.ceil(height*scale) <= settings.OCR_MAX_RENDER_PIXELS:
                    break
                scale *= .99
            if math.ceil(width*scale)*math.ceil(height*scale) > settings.OCR_MAX_RENDER_PIXELS:
                raise ValueError('Preview pixel limit')
            bitmap = page.render(scale=scale)
            try:
                image = bitmap.to_pil()
                try:
                    if image.width * image.height > settings.OCR_MAX_RENDER_PIXELS:
                        raise ValueError('Preview pixel limit')
                    output = io.BytesIO(); image.save(output, format='PNG')
                finally:
                    image.close()
            finally:
                bitmap.close()
        finally:
            page.close()
    finally:
        document.close()
    if output.tell() > 8388608:
        raise ValueError('Preview byte limit')
    return output.getvalue()


def register(router):
    temporary = Path("private-storage/ocr-temp").resolve()
    temporary.mkdir(parents=True, exist_ok=True, mode=0o700)
    if temporary.is_symlink():
        raise RuntimeError("Private OCR temp directory must not be a link")
    tempfile.tempdir = str(temporary)
    if settings.OCR_AI_FALLBACK_ENABLED:
        raise RuntimeError(
            "External OCR AI providers are not authorized/configured; keep fallback disabled"
        )
    if settings.OCR_DEFAULT_ENGINE not in ("rapidocr", "paddleocr"):
        raise RuntimeError("Only locally verified OCR engines may be selected")
    if settings.OCR_DEFAULT_ENGINE == "paddleocr":
        from .paddle_engine import available
        from importlib.util import find_spec

        if not available() or find_spec("paddleocr") is None:
            raise RuntimeError(
                "Paddle requires the isolated compatible runtime and explicit model setup"
            )
    limits = {
        "OCR_MAX_PAGES": (50, 1, 50),
        "OCR_MAX_RENDER_PIXELS": (12000000, 100000, 20000000),
        "OCR_MAX_TOTAL_PIXELS": (120000000, 100000, 250000000),
        "OCR_JOB_TIMEOUT_SECONDS": (180, 10, 180),
    }
    for key, (default, minimum, maximum) in limits.items():
        value = getattr(settings, key, default)
        if not minimum <= value <= maximum:
            raise RuntimeError("Invalid bounded OCR configuration: " + key)

    def shutdown_worker():
        global _pool, _manager, _worker_model_initialized
        if _pool is not None:
            terminate_pool(_pool)
            _pool = None
        if _manager is not None:
            _manager.shutdown()
            _manager = None
        _worker_model_initialized = False

    router.add_event_handler("shutdown", shutdown_worker)

    if settings.OCR_WORKER_CONCURRENCY != 1:
        raise RuntimeError(
            "Initial CPU worker concurrency must remain one until measured scaling review"
        )

    @router.get("/capabilities")
    def capabilities(x_service_key: str = Header(default="")):
        if not settings.OCR_SERVICE_KEY or not secrets.compare_digest(
            settings.OCR_SERVICE_KEY, x_service_key
        ):
            raise HTTPException(403, "Internal service authentication required")
        return {
            **readiness(),
            "enabled": settings.OCR_ENABLED,
            "initialized": _worker_model_initialized,
            "schemaVersion": "ocr-v2",
            "maxPages": settings.OCR_MAX_PAGES,
            "maxRenderPixels": settings.OCR_MAX_RENDER_PIXELS,
            "modelIntegrity": "verified-at-initialization"
            if _worker_model_initialized
            else "not-initialized",
            "maxBytes": 26214400,
            "workerConcurrency": 1,
            "selectiveRouting": {"enabled": settings.OCR_SECONDARY_ENABLED,
                                 "languageSelection": "explicit Hindi hint or observed Devanagari; otherwise English"},
            "workerIsolation": "persistent-spawn-process",
            "workerResourceBoundary": "Windows Job Object: per-child committed memory and CPU hard cap; not a security sandbox" if __import__("os").name == "nt" else "Deployment OS limits require configuration",
            "formats": ["PDF", "PNG", "JPEG", "DOCX"],
        }

    @router.post("/analyze")
    def analyze_document(
        file: UploadFile = File(...),
        selected_type: str = Form(default="other"),
        x_service_key: str = Header(default=""),
    ):
        global _pool, _manager
        if not settings.OCR_SERVICE_KEY or not secrets.compare_digest(
            settings.OCR_SERVICE_KEY, x_service_key
        ):
            raise HTTPException(403, "Internal service authentication required")
        if not settings.OCR_ENABLED:
            raise HTTPException(503, "Local OCR is disabled")
        if not 1 <= len(selected_type) <= 100 or not all(
            c.isalnum() or c in "_-" for c in selected_type
        ):
            raise HTTPException(422, "Invalid selected type")
        try:
            data = file.file.read(26214401)
        finally:
            file.file.close()
        if not data or len(data) > 26214400:
            raise HTTPException(413, "Document size limit")
        if not _slot.acquire(False):
            raise HTTPException(429, "OCR worker busy; retry later")
        try:
            if _manager is None:
                _manager = multiprocessing.get_context("spawn").Manager()
            if _pool is None:
                _pool = ProcessPoolExecutor(
                    max_workers=1, mp_context=multiprocessing.get_context("spawn"), initializer=install_worker_limits
                )
            events = _manager.Queue(maxsize=200)
            future = _pool.submit(run_job, data, selected_type, events)
        except Exception as error:
            if isinstance(error, BrokenProcessPool) and _pool is not None:
                terminate_pool(_pool)
                _pool = None
            _slot.release()
            raise HTTPException(503, "OCR worker unavailable")
        cleaned = False
        cleanup_lock = threading.Lock()

        def cleanup():
            nonlocal cleaned
            global _pool, _worker_model_initialized
            with cleanup_lock:
                if cleaned:
                    return
                cleaned = True
            try:
                broken = False
                if future.done():
                    try:
                        broken = isinstance(future.exception(), BrokenProcessPool)
                    except Exception:
                        broken = True
                if (not future.done() or broken) and _pool is not None:
                    terminate_pool(_pool)
                    _pool = None
                    _worker_model_initialized = False
            finally:
                _slot.release()

        async def stream():
            global _pool, _worker_model_initialized
            start = time.monotonic()
            try:
                while not future.done():
                    if time.monotonic() - start > 190:
                        raise TimeoutError("Processing timeout")
                    try:
                        yield (
                            json.dumps(await asyncio.to_thread(events.get, True, 0.25))
                            + "\n"
                        )
                    except queue.Empty:
                        yield json.dumps({"event": "heartbeat"}) + "\n"
                while not events.empty():
                    yield json.dumps(events.get()) + "\n"
                result = future.result()
                _worker_model_initialized = _worker_model_initialized or any(
                    e.get("name") in ('rapidocr','paddleocr') for e in result["engines"]
                )
                encoded = json.dumps({"event": "result", "result": result})
                if len(encoded) > 2500000:
                    raise ValueError("Result size limit")
                yield encoded + "\n"
            except Exception as exc:
                code = (
                    "RESOURCE_LIMIT"
                    if isinstance(exc, (TimeoutError, MemoryError))
                    or isinstance(exc, ValueError)
                    and "limit" in str(exc).lower()
                    else "UNREADABLE_DOCUMENT"
                    if isinstance(exc, (ValueError, OSError))
                    else "MODEL_UNAVAILABLE"
                    if "MODEL_UNAVAILABLE" in str(exc)
                    else "PROCESSING_UNAVAILABLE"
                )
                yield (
                    json.dumps(
                        {
                            "event": "error",
                            "code": code,
                            "message": "Processing failed or exceeded resource limits; original file remains saved.",
                        }
                    )
                    + "\n"
                )
            finally:
                cleanup()

        class ManagedResponse(StreamingResponse):
            async def __call__(self, scope, receive, send):
                try:
                    await super().__call__(scope, receive, send)
                finally:
                    cleanup()

        return ManagedResponse(
            stream(),
            media_type="application/x-ndjson",
            headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
        )

    @router.post('/preview-page')
    def preview_page(file: UploadFile = File(...), page: int = Form(default=1), x_service_key: str = Header(default='')):
        global _pool, _worker_model_initialized
        if not settings.OCR_SERVICE_KEY or not secrets.compare_digest(settings.OCR_SERVICE_KEY,x_service_key):
            raise HTTPException(403,'Internal service authentication required')
        if not settings.OCR_ENABLED:
            raise HTTPException(503,'Document processing unavailable')
        try:
            data=file.file.read(26214401)
        finally:
            file.file.close()
        if not data or len(data)>26214400 or not 1<=page<=50:
            raise HTTPException(422,'Bounded PDF page required')
        if not _slot.acquire(False):
            raise HTTPException(429,'Document worker busy; retry shortly')
        try:
            if _pool is None:
                _pool=ProcessPoolExecutor(max_workers=1,mp_context=multiprocessing.get_context('spawn'),initializer=install_worker_limits)
            future=_pool.submit(render_page_job,data,page)
            try:
                rendered=future.result(timeout=20)
            except TimeoutError:
                terminate_pool(_pool);_pool=None;_worker_model_initialized=False
                raise HTTPException(503,'Preview timed out; original download remains available')
            except BrokenProcessPool:
                terminate_pool(_pool);_pool=None;_worker_model_initialized=False
                raise HTTPException(503,'Preview worker unavailable')
            except Exception:
                raise HTTPException(422,'Page cannot be rendered within safe limits')
            return Response(rendered,media_type='image/png',headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
        finally:
            _slot.release()
