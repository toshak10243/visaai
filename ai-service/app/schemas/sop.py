from pydantic import BaseModel, Field
from typing import List, Optional


class InlineComment(BaseModel):
    original_text: str
    issue: str
    suggestion: str


class SopAnalysisRequest(BaseModel):
    sop_text: str
    target_country: str
    target_university: str
    course_name: str
    applicant_background: Optional[str] = None


class SopAnalysisResponse(BaseModel):
    overall_score: int = Field(..., ge=0, le=100)
    academic_intent_score: int = Field(..., ge=0, le=100)
    financial_clarity_score: int = Field(..., ge=0, le=100)
    return_intent_score: int = Field(..., ge=0, le=100)
    career_plan_score: int = Field(..., ge=0, le=100)
    readiness_score: int = Field(..., ge=0, le=100)
    strengths: List[str]
    critical_weaknesses: List[str]
    return_intent_analysis: str
    inline_feedback: List[InlineComment]
    word_count: int


class SopDraftRequest(BaseModel):
    target_country: str
    target_university: str
    target_course: str
    academic_background: str
    career_goals: str
    financial_situation: str
    work_experience: Optional[str] = None
    reasons_for_university: Optional[str] = None


class SopDraftResponse(BaseModel):
    sop_draft: str
    word_count: int
    structure_sections: List[str]

