from fastapi import APIRouter
from app.api.v1.endpoints import (
    health, documents, interview
)

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(documents.router, prefix="/documents", tags=["AI Document Verification"])
# The old unauthenticated sop, risk, chatbot and shortlist demos returned invented results.
# They are intentionally not registered.
api_router.include_router(interview.router, prefix="/interview", tags=["AI Mock Interview"])
