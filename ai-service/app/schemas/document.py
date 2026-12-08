from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any


class DocumentVerifyRequest(BaseModel):
    document_type: str = Field(..., description="passport, bank_statement, offer_letter, cas, coe, i20, transcript")
    target_country: str = Field(..., description="UK, Australia, USA, Canada, New Zealand")
    applicant_name: str
    course_start_date: Optional[str] = None
    course_end_date: Optional[str] = None
    file_content_base64: Optional[str] = None
    raw_text: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class VerificationIssue(BaseModel):
    severity: str = Field(..., description="critical, warning, info")
    field: str
    message: str
    recommendation: str


class DocumentVerifyResponse(BaseModel):
    document_type: str
    status: str = Field(..., description="Passed, Warning, Failed")
    confidence_score: float
    mrz_valid: Optional[bool] = None
    name_matched: bool = True
    expiry_valid: bool = True
    minimum_balance_met: Optional[bool] = None
    extracted_data: Dict[str, Any] = Field(default_factory=dict)
    issues: List[VerificationIssue] = Field(default_factory=list)
    summary: str
    disclaimer: str = (
        "AI verification is a guidance tool only and does not guarantee visa approval. "
        "Always cross-check with official consulate or registered migration advisor."
    )

