from fastapi import FastAPI
from app.core.config import settings
from app.api.v1.router import api_router

development = settings.ENVIRONMENT == "development"

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Private document and interview service. Only the backend may call it.",
    openapi_url=f"{settings.API_V1_STR}/openapi.json" if development else None,
    docs_url=f"{settings.API_V1_STR}/docs" if development else None,
    redoc_url=None,
)

from app.document_intelligence.boundary import DocumentBodyBoundary
app.add_middleware(DocumentBodyBoundary)
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/")
@app.get("/docs")
async def root():
    return {
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "healthy",
        "docs": f"{settings.API_V1_STR}/docs",
        "health": f"{settings.API_V1_STR}/health"
    }
