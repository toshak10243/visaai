from pydantic import BaseModel, Field
from typing import List, Optional


class ChatMessage(BaseModel):
    role: str = Field(..., description="user or assistant")
    content: str


class ChatQueryRequest(BaseModel):
    message: str
    target_country: Optional[str] = None
    visa_type: Optional[str] = None
    conversation_history: List[ChatMessage] = Field(default_factory=list)


class ChatQueryResponse(BaseModel):
    answer: str
    official_source_links: List[str]
    disclaimer: str = (
        "Disclaimer: This platform provides automated guidance only and is not legal immigration advice. "
        "For complex visa queries, consult a qualified immigration solicitor or MARA/RCIC advisor."
    )
    should_escalate: bool = False

