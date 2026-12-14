"""Optional isolated OCR-only ASGI entrypoint, reusing the existing private router.

No new queue, parser or storage path; native app.main remains the default service.
"""

from fastapi import FastAPI
from app.api.v1.endpoints.documents import router
from .boundary import DocumentBodyBoundary

app = FastAPI(
    title="AbroadOS private isolated OCR",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.add_middleware(DocumentBodyBoundary)
app.include_router(router, prefix="/api/v1/documents")
