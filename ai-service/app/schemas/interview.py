from pydantic import BaseModel, Field
from typing import List, Optional


class InterviewQuestionRequest(BaseModel):
    target_country: str
    visa_type: str
    category: Optional[str] = "general" # academic, financial, career_intent, return_ties
    difficulty: Optional[str] = "medium"
    previous_questions: List[str] = Field(default_factory=list)


class InterviewQuestionResponse(BaseModel):
    question_id: str
    question: str
    category: str
    intent_explanation: str
    tips: List[str]


class AnswerEvaluationRequest(BaseModel):
    target_country: str
    question: str
    user_answer: str
    category: Optional[str] = "general"


class AnswerEvaluationResponse(BaseModel):
    score: int = Field(..., ge=0, le=100)
    relevance: str
    clarity: str
    confidence_level: str
    length_verdict: str # Too short, Ideal, Too long
    return_intent_clarity: str
    feedback: str
    improved_sample_answer: str


class SessionSummaryRequest(BaseModel):
    target_country: str
    session_history: List[dict]


class SessionSummaryResponse(BaseModel):
    overall_readiness_score: int
    strongest_answers: List[str]
    weakest_answers: List[str]
    top_3_improvement_areas: List[str]
    verdict: str

