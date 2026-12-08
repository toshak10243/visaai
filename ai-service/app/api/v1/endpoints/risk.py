from fastapi import APIRouter
from app.schemas.risk import RefusalRiskRequest, RefusalRiskResponse, RiskFactor

router = APIRouter()


@router.post("/calculate", response_model=RefusalRiskResponse)
async def calculate_refusal_risk(payload: RefusalRiskRequest):
    """
    FR-RISK-01 to FR-RISK-06: Visa Refusal Risk Assessment
    """
    factors = []
    risk_points = 0 # 0 to 100

    # 1. Financial Sufficiency
    if payload.total_budget_inr >= payload.required_funds_inr * 1.15:
        factors.append(RiskFactor(
            factor_name="Financial Sufficiency",
            status="Green",
            weight_percentage=30,
            reason="Available liquid funds exceed required country threshold by >15%.",
            action_to_reduce="Maintain required balance continuously for minimum 28 days without sudden deposits."
        ))
    elif payload.total_budget_inr >= payload.required_funds_inr:
        risk_points += 15
        factors.append(RiskFactor(
            factor_name="Financial Sufficiency",
            status="Amber",
            weight_percentage=30,
            reason="Funds meet exact threshold with no contingency buffer for exchange fluctuations.",
            action_to_reduce="Add additional savings or an approved education loan sanction letter."
        ))
    else:
        risk_points += 35
        factors.append(RiskFactor(
            factor_name="Financial Sufficiency",
            status="Red",
            weight_percentage=30,
            reason=f"Shortfall detected against official {payload.target_country} living and tuition requirements.",
            action_to_reduce="Secure sanctioned education loan or co-sponsor affidavit with ITR records."
        ))

    # 2. English Proficiency
    min_score = 6.5 if payload.target_country in ["UK", "Australia", "Canada"] else 6.0
    if payload.ielts_or_equivalent_score >= min_score + 0.5:
        factors.append(RiskFactor(
            factor_name="Language Proficiency",
            status="Green",
            weight_percentage=20,
            reason="English proficiency exceeds university and consular minimum requirements.",
            action_to_reduce="Ensure test score report remains valid through the expected visa decision date."
        ))
    elif payload.ielts_or_equivalent_score >= min_score:
        risk_points += 5
        factors.append(RiskFactor(
            factor_name="Language Proficiency",
            status="Amber",
            weight_percentage=20,
            reason="English score meets minimum cutoff, but borderline for certain competitive courses.",
            action_to_reduce="Consider retaking test to achieve 7.0+ if applying to Tier-1 universities."
        ))
    else:
        risk_points += 20
        factors.append(RiskFactor(
            factor_name="Language Proficiency",
            status="Red",
            weight_percentage=20,
            reason="Score falls short of standard direct degree entry requirements.",
            action_to_reduce="Retake IELTS/PTE or enroll in approved pre-sessional English program."
        ))

    # 3. Prior Visa Refusal History
    if payload.has_prior_refusal:
        risk_points += 30
        factors.append(RiskFactor(
            factor_name="Prior Visa History",
            status="Red",
            weight_percentage=25,
            reason="Prior refusal exists on record. Immigration officers scrutinize previous refusal reasons thoroughly.",
            action_to_reduce="Disclose previous refusal honestly in SOP and application; attach an explicit Refusal Explanation Letter addressing past grounds."
        ))
    else:
        factors.append(RiskFactor(
            factor_name="Prior Visa History",
            status="Green",
            weight_percentage=25,
            reason="Clean visa history with no prior refusals recorded.",
            action_to_reduce="Maintain accurate travel disclosures on application forms."
        ))

    # 4. Academic Gap
    if payload.has_academic_gap and payload.gap_duration_months > 12:
        risk_points += 15
        factors.append(RiskFactor(
            factor_name="Academic/Employment Continuity",
            status="Amber",
            weight_percentage=15,
            reason=f"Academic gap of {payload.gap_duration_months} months detected.",
            action_to_reduce="Provide verifiable work experience letters, payslips, or certification proof covering every gap month."
        ))
    else:
        factors.append(RiskFactor(
            factor_name="Academic/Employment Continuity",
            status="Green",
            weight_percentage=15,
            reason="Continuous academic and professional progression without unverified gaps.",
            action_to_reduce="Include all degrees and transcripts in chronological order."
        ))

    overall_label = "Low" if risk_points < 25 else ("Medium" if risk_points < 50 else "High")
    consult_needed = overall_label == "High"

    action_plan = [
        "Ensure all financial records adhere strictly to the 28-day holding rule",
        "Draft SOP highlighting long-term career aspirations situated firmly in India"
    ]
    if payload.has_prior_refusal:
        action_plan.append("Prepare comprehensive prior refusal justification document")
    if consult_needed:
        action_plan.append("Consultation with an accredited immigration advisor is strongly recommended")

    return RefusalRiskResponse(
        overall_risk_score=overall_label,
        risk_percentage=min(risk_points, 100),
        risk_factors=factors,
        prior_refusal_guidance="Disclose all previous refusals truthfully. Provide original refusal letter and document evidence resolving past issues." if payload.has_prior_refusal else None,
        gap_letter_needed=payload.has_academic_gap and payload.gap_duration_months > 6,
        consult_recommended=consult_needed,
        action_plan=action_plan
    )

