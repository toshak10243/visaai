"""Closed provider-neutral boundary. No provider implementation or network call is enabled."""

from decimal import Decimal
from typing import Protocol, Literal
from pydantic import Field
from .contracts import StrictModel, ExtractedField


class FallbackRequest(StrictModel):
    purpose: Literal["structured-extraction-only"] = "structured-extraction-only"
    necessary_text: str = Field(max_length=12000)
    allowed_fields: list[str] = Field(max_length=40)
    consent_reference: str = Field(min_length=1, max_length=100)


class BudgetPolicy(StrictModel):
    enabled: bool = False
    maximum_requests_per_document: int = Field(default=0, ge=0, le=3)
    daily_limit: Decimal = Field(default=Decimal("0"), ge=0)
    monthly_limit: Decimal = Field(default=Decimal("0"), ge=0)


class ExtractionProvider(Protocol):
    def extract(self, request: FallbackRequest) -> list[ExtractedField]: ...


def validate_evidence(request: FallbackRequest, fields: list[ExtractedField]):
    for field in fields:
        if (
            field.key not in request.allowed_fields
            or field.origin != "extracted"
            or not field.source
            or field.source.text not in request.necessary_text
            or not field.original
            or field.original not in field.source.text
        ):
            raise ValueError("Unsubstantiated AI extraction value")
    return fields


def authorize_external_fallback(*args, **kwargs):
    # Closed until a reviewed consent/data-minimization policy, persistent quota ledger,
    # approved provider/model/pricing and explicit paid-call authorization are implemented.
    raise PermissionError(
        "External document AI fallback is disabled; local extraction/review remains available"
    )
