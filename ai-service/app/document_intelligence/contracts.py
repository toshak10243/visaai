"""Versioned extraction contracts. Values are evidence, never issuer authentication."""

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class TextFragment(StrictModel):
    text: str = Field(max_length=2000)
    bbox: list[list[float]] | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    method: str


class Source(StrictModel):
    page: int | None = None
    span: tuple[int, int] | None = None
    text: str = Field(max_length=2000)
    bbox: list[list[float]] | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    method: str
    fragments: list[TextFragment] = Field(default_factory=list, max_length=32)


class ExtractedField(StrictModel):
    key: str
    label: str
    original: str | None
    normalized: str | None
    dataType: str = "text"
    source: Source | None = None
    origin: Literal["extracted", "calculated", "missing"] = "extracted"
    reviewRequired: bool = True


class Finding(StrictModel):
    ruleId: str
    ruleVersion: str = "1"
    severity: Literal["INFO", "WARNING", "ERROR", "REVIEW_REQUIRED"]
    field: str | None = None
    message: str
    expected: str | None = None
    source: Source | None = None


class Page(StrictModel):
    number: int
    method: str
    width: int | None = None
    height: int | None = None
    text: str = Field(max_length=50000)
    lines: list[Source] = Field(max_length=5000)
    quality: dict = Field(default_factory=dict)
    durationMs: float


class ResumeRecord(StrictModel):
    organization: str | None = None
    title: str | None = None
    qualification: str | None = None
    specialization: str | None = None
    gradeText: str | None = None
    location: str | None = None
    startMonth: str | None = None
    endMonth: str | None = None
    startYear: int | None = None
    endYear: int | None = None
    datePrecision: Literal['month','year','unknown'] = 'unknown'
    current: bool = False
    dateText: str | None = None
    responsibilities: list[str] = Field(default_factory=list, max_length=40)
    source: Source
    reviewRequired: bool = True


class Resume(StrictModel):
    schemaVersion: str = "resume-v1"
    education: list[ResumeRecord] = Field(default_factory=list, max_length=30)
    employment: list[ResumeRecord] = Field(default_factory=list, max_length=30)
    skills: list[str] = Field(default_factory=list, max_length=100)
    projects: list[str] = Field(default_factory=list, max_length=40)
    certifications: list[str] = Field(default_factory=list, max_length=40)
    awards: list[str] = Field(default_factory=list, max_length=40)
    languages: list[str] = Field(default_factory=list, max_length=40)
    professionalLinks: list[str] = Field(default_factory=list, max_length=20)
    skillCategories: dict[str, list[str]] = Field(default_factory=dict, max_length=30)
    sectionSources: dict[str, list[Source]] = Field(default_factory=dict, max_length=10)
    experienceMonths: int | None = None
    experienceAsOf: str
    experienceMethod: str = "union-of-explicit-month-intervals; inclusive printed end month; excludes current incomplete month"
    limitations: list[str] = Field(default_factory=list)


class Result(StrictModel):
    schemaVersion: str = "ocr-v2"
    selectedType: str
    detectedType: str
    classificationEvidence: list[str]
    classificationConfidence: float | None = None
    pageClassifications: list[dict] = Field(default_factory=list, max_length=50)
    language: str = "undetermined"
    pages: list[Page] = Field(max_length=50)
    pageCount: int | None
    rawText: str = Field(max_length=250000)
    fields: list[ExtractedField] = Field(max_length=160)
    tables: list[dict] = Field(max_length=100)
    resume: Resume | None = None
    findings: list[Finding] = Field(max_length=1000)
    engines: list[dict]
    durationMs: float
    status: Literal["COMPLETED", "PARTIAL"]
    limitations: list[str]
    multiEngine: dict | None = None
    aiFallback: dict = Field(
        default_factory=lambda: {
            "enabled": False,
            "status": "DISABLED",
            "externalRequests": 0,
        }
    )
    authenticityVerified: Literal[False] = False
    issuerVerification: Literal["NOT_PERFORMED"] = "NOT_PERFORMED"
