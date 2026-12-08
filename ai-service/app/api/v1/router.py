from fastapi import APIRouter
from app.api.v1.endpoints import (
    health, documents, sop, interview, risk, chatbot, shortlist
)

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(documents.router, prefix="/documents", tags=["AI Document Verification"])
api_router.include_router(sop.router, prefix="/sop", tags=["AI SOP Builder"])
api_router.include_router(interview.router, prefix="/interview", tags=["AI Mock Interview"])
api_router.include_router(risk.router, prefix="/risk", tags=["Refusal Risk Engine"])
api_router.include_router(chatbot.router, prefix="/chat", tags=["24/7 AI Chatbot"])
api_router.include_router(shortlist.router, prefix="/shortlist", tags=["University Shortlisting"])

