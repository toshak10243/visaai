from fastapi import APIRouter
from app.core.config import settings

router = APIRouter()


@router.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "environment": settings.ENVIRONMENT,
        "claude_configured": bool(settings.ANTHROPIC_API_KEY),
        "whisper_configured": bool(settings.OPENAI_API_KEY),
    }

