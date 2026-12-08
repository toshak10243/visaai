from pydantic import BaseModel, Field
from typing import List, Optional


class RiskFactor(BaseModel):
    factor_name: str
    status: str = Field(..., description="Green, Amber, Red")
    weight_percentage: int
    reason: str
    action_to_reduce: str


class RefusalRiskRequest(BaseModel):
    target_country: str
    course_level: str
    ielts_or_equivalent_score: float
    total_budget_inr: float
    required_funds_inr: float
    has_prior_refusal: bool = False
    prior_refusal_details: Optional[str] = None
    has_academic_gap: bool = False
    gap_duration_months: int = 0
    travel_history_count: int = 0
    career_alignment: str = "high" # high, medium, low


class RefusalRiskResponse(BaseModel):
    overall_risk_score: str = Field(..., description="Low, Medium, High")
    risk_percentage: int = Field(..., ge=0, le=100)
    risk_factors: List[RiskFactor]
    prior_refusal_guidance: Optional[str] = None
    gap_letter_needed: bool = False
    consult_recommended: bool = False
    action_plan: List[str]

