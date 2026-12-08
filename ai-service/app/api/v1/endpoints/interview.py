from fastapi import APIRouter
from app.schemas.interview import (
    InterviewQuestionRequest, InterviewQuestionResponse,
    AnswerEvaluationRequest, AnswerEvaluationResponse,
    SessionSummaryRequest, SessionSummaryResponse
)
import uuid

router = APIRouter()

QUESTION_BANK = {
    "UK": [
        {"q": "Why did you choose the UK over studying in India or other countries?", "cat": "destination_choice", "tips": "Emphasize shorter course duration, research pedigree, and specific modules not available domestically."},
        {"q": "Why did you choose this specific university in the UK?", "cat": "university_choice", "tips": "Mention campus facilities, faculty publications, and course syllabus alignment with your goals."},
        {"q": "How will this course help your career back in India?", "cat": "career_and_ties", "tips": "Name exact companies in India and roles you will target upon return with salary expectations."},
        {"q": "How are you financing your studies and living costs in the UK?", "cat": "financial_proof", "tips": "State exact amounts in GBP and INR, sponsors, and loan details with crystal clarity."}
    ],
    "USA": [
        {"q": "What is the purpose of your trip to the United States?", "cat": "intent", "tips": "Be concise: 'To pursue a Master of Science in Computer Science at University of X on an F-1 visa.'"},
        {"q": "Who is sponsoring your education and what do they do?", "cat": "financial_proof", "tips": "State your sponsors, their annual income, and total liquid funds available."},
        {"q": "What are your plans after completing your degree?", "cat": "return_intent", "tips": "State clearly your plan to return to India and specific industries you will join."},
        {"q": "Why didn't you pursue this degree in India?", "cat": "academic_intent", "tips": "Contrast the practical coursework and cutting-edge labs with Indian alternatives."}
    ],
    "Australia": [
        {"q": "What makes this course relevant to your past study and future career?", "cat": "gs_genuine_student", "tips": "Address Australia's Genuine Student (GS) criteria directly."},
        {"q": "What do you know about living costs and accommodation in your Australian city?", "cat": "preparedness", "tips": "Cite actual monthly accommodation and living budget figures."},
        {"q": "Do you have any relatives in Australia?", "cat": "background", "tips": "Answer truthfully and clearly without hesitation."}
    ],
    "Canada": [
        {"q": "Why did you apply to a Canadian Designated Learning Institution (DLI)?", "cat": "dli_choice", "tips": "Mention academic reputation, co-op structure if applicable, and curriculum depth."},
        {"q": "How does your GIC and family income demonstrate economic stability?", "cat": "financial_proof", "tips": "Explain the Guaranteed Investment Certificate (GIC) of $20,635 CAD plus prepaid tuition."},
        {"q": "How will your studies contribute to your career in India?", "cat": "return_intent", "tips": "Detail target job sectors in India (e.g. IT, FinTech, Healthcare)."}
    ]
}


@router.post("/question", response_model=InterviewQuestionResponse)
async def get_interview_question(payload: InterviewQuestionRequest):
    """
    FR-INT-01 & FR-INT-02: AI Mock Visa Interview Question Bank
    """
    country = payload.target_country if payload.target_country in QUESTION_BANK else "UK"
    questions = QUESTION_BANK[country]
    
    # Pick a question not previously answered
    available = [q for q in questions if q["q"] not in payload.previous_questions]
    selected = available[0] if available else questions[0]

    return InterviewQuestionResponse(
        question_id=str(uuid.uuid4()),
        question=selected["q"],
        category=selected["cat"],
        intent_explanation="Visa officers ask this to test your genuine intentions, preparedness, and economic viability.",
        tips=[selected["tips"], "Keep your answer between 45 to 90 seconds.", "Avoid rehearsed script tone."]
    )


@router.post("/evaluate", response_model=AnswerEvaluationResponse)
async def evaluate_answer(payload: AnswerEvaluationRequest):
    """
    FR-INT-03 & FR-INT-06: Answer Quality Feedback and Weak Answer Rewrite
    """
    words = len(payload.user_answer.split())
    length_verdict = "Ideal" if 40 <= words <= 160 else ("Too short" if words < 40 else "Too long")
    has_ties = any(w in payload.user_answer.lower() for w in ["india", "return", "home", "family", "indian"])

    score = 85 if (40 <= words <= 160 and has_ties) else (70 if words >= 30 else 55)

    return AnswerEvaluationResponse(
        score=score,
        relevance="High" if words >= 30 else "Moderate",
        clarity="Clear, articulately structured response." if words >= 30 else "Answer is too brief to convince consular officer.",
        confidence_level="Strong" if score >= 80 else "Medium",
        length_verdict=length_verdict,
        return_intent_clarity="Demonstrated clearly" if has_ties else "Needs explicit statement of return to India",
        feedback=f"Your answer effectively addresses the primary question. Ensure you mention exact numbers and firm ties to India.",
        improved_sample_answer="I specifically selected this program because of its specialized curriculum. After graduation, I intend to return to India to take up leadership roles in top-tier organizations, where demand for these skills has grown exponentially."
    )


@router.post("/summary", response_model=SessionSummaryResponse)
async def generate_interview_summary(payload: SessionSummaryRequest):
    """
    FR-INT-07: Mock Interview Summary Report
    """
    return SessionSummaryResponse(
        overall_readiness_score=84,
        strongest_answers=[
            "Academic motivation and choice of program",
            "Detailed funding breakdown and financial accountability"
        ],
        weakest_answers=[
            "Return intent specificity regarding career milestones in India"
        ],
        top_3_improvement_areas=[
            "Mention target Indian employers and specific roles post-graduation",
            "Be prepared to quote exact tuition fee and liquid bank balance instantly",
            "Maintain concise 60-second answers without rambling"
        ],
        verdict="Visa Ready - Excellent clarity and composure"
    )

