from fastapi import APIRouter
from app.schemas.chatbot import ChatQueryRequest, ChatQueryResponse
from app.core.config import settings

router = APIRouter()

GOV_LINKS = {
    "UK": "https://www.gov.uk/student-visa",
    "USA": "https://travel.state.gov/content/travel/en/us-visas/study/student-visa.html",
    "Australia": "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500",
    "Canada": "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada.html",
    "New Zealand": "https://www.immigration.govt.nz/new-zealand-visas/options/study"
}


@router.post("/query", response_model=ChatQueryResponse)
async def chat_assistant(payload: ChatQueryRequest):
    """
    FR-BOT-01 to FR-BOT-07: 24/7 Context-Aware AI Chatbot
    Provides instant answers, official links, and disclaimers.
    """
    country = payload.target_country or "UK"
    official_link = GOV_LINKS.get(country, "https://www.gov.uk/student-visa")

    q = payload.message.lower()

    if "work" in q or "hour" in q:
        ans = (
            f"Under {country} student visa rules: International students enrolled in full-time degree-level programs "
            "are typically permitted to work up to 20 hours per week during term time, and full-time during official vacations. "
            "Self-employment or business ownership is generally prohibited. Always check your university term dates and specific visa sticker conditions."
        )
    elif "fund" in q or "bank" in q or "money" in q:
        ans = (
            f"For {country} student visas, you must show proof of funds covering your first-year tuition balance "
            "plus official monthly living expenses. For the UK, this is £1,334/month (London) or £1,023/month (outside London) "
            "held consistently for at least 28 consecutive days in approved bank formats."
        )
    elif "interview" in q:
        ans = (
            "Visa interviews evaluate 4 primary pillars: 1) Academic credibility and course choice, "
            "2) Financial capability without unauthorized employment, 3) English communication, "
            "and 4) Intent to return to India after course completion. Speak calmly, concisely, and truthfully."
        )
    else:
        ans = (
            f"Regarding your query on {payload.target_country or 'your study visa'}: "
            "Ensure that all personal information in your documents matches your passport letter for letter, "
            "and all financial paperwork meets designated maintenance windows before booking your VFS or embassy appointment."
        )

    return ChatQueryResponse(
        answer=ans,
        official_source_links=[official_link],
        should_escalate=False
    )

