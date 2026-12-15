"""Authenticate and bound document request bodies before multipart spooling."""

import secrets
from starlette.responses import JSONResponse
from starlette.exceptions import HTTPException
from app.core.config import settings


class DocumentBodyBoundary:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "")
        if scope.get("type") != "http" or path not in [
            "/api/v1/documents/analyze",
            "/api/v1/documents/extract",
            "/api/v1/documents/inspect",
            "/api/v1/documents/capabilities",
            "/api/v1/documents/preview-page",
        ]:
            return await self.app(scope, receive, send)
        headers = dict(scope.get("headers", []))
        key = headers.get(b"x-service-key", b"").decode("utf-8", errors="replace")
        if not settings.OCR_SERVICE_KEY or not secrets.compare_digest(
            settings.OCR_SERVICE_KEY, key
        ):
            return await JSONResponse(
                {"detail": "Internal service authentication required"}, 403
            )(scope, receive, send)
        limit = 27 * 1024 * 1024
        try:
            length = int(headers.get(b"content-length", b"0"))
        except ValueError:
            return await JSONResponse({"detail": "Invalid body length"}, 400)(
                scope, receive, send
            )
        if length < 0 or length > limit:
            return await JSONResponse({"detail": "Document request limit"}, 413)(
                scope, receive, send
            )
        consumed = 0

        async def bounded_receive():
            nonlocal consumed
            message = await receive()
            if message["type"] == "http.request":
                consumed += len(message.get("body", b""))
                if consumed > limit:
                    raise HTTPException(413, "Document request limit")
            return message

        await self.app(scope, bounded_receive, send)
