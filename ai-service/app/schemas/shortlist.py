from pydantic import BaseModel, Field
from typing import List, Optional


class UniversityShortlistRequest(BaseModel):
    target_country: str
    academic_percentage_or_cgpa: float
    grading_scale: str = "10_point" # 10_point, percentage, 4_point
    english_test: str = "IELTS"
    english_score: float
    annual_budget_inr: float
    intended_major: str
    work_experience_years: float = 0


class ShortlistedUniversity(BaseModel):
    name: str
    country: str
    qs_ranking: int
    category: str = Field(..., description="Dream, Target, Safe")
    acceptance_probability: int = Field(..., ge=0, le=100)
    annual_tuition_fee_inr: float
    estimated_living_cost_inr: float
    roi_score: float
    visa_sponsorship_status: str
    key_highlights: List[str]


class UniversityShortlistResponse(BaseModel):
    universities: List[ShortlistedUniversity]
    total_shortlisted: int
    dream_count: int
    target_count: int
    safe_count: int

