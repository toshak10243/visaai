from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

class Dimension(StrictModel):
    score: int = Field(ge=0, le=4, strict=True)
    reason: str = Field(min_length=1, max_length=500)
    quote: str = Field(min_length=1, max_length=500)

class InterviewFeedback(StrictModel):
    relevance: Dimension
    specificity: Dimension
    clarity: Dimension
    strengths: list[str] = Field(min_length=0, max_length=3)
    improvements: list[str] = Field(min_length=1, max_length=3)
    consistency_notes: list[str] = Field(min_length=0, max_length=3)
    answer_outline: str = Field(min_length=1, max_length=1200)
    follow_up: str | None = Field(default=None, max_length=350)

class InterviewTurnRequest(StrictModel):
    country: Literal['CA', 'AU', 'DE']
    question: str = Field(min_length=1, max_length=500)
    answer: str = Field(min_length=1, max_length=4000)
    profile: dict[str, str] = Field(default_factory=dict, max_length=8)
    previous_questions: list[str] = Field(default_factory=list, max_length=8)
