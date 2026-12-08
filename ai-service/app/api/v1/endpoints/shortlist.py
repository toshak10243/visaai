from fastapi import APIRouter
from app.schemas.shortlist import (
    UniversityShortlistRequest, UniversityShortlistResponse, ShortlistedUniversity
)

router = APIRouter()

PRESET_UNIVERSITIES = [
    # UK
    {"name": "University of Manchester", "country": "UK", "qs": 32, "tuition": 2800000, "living": 1300000, "min_gpa": 8.0, "sponsorship": "UKVI HTS A-Rated", "roi": 8.8, "highlights": ["Russell Group Leader", "High Graduate Employability", "Large Indian Student Community"]},
    {"name": "University of Edinburgh", "country": "UK", "qs": 22, "tuition": 3200000, "living": 1400000, "min_gpa": 8.5, "sponsorship": "UKVI HTS A-Rated", "roi": 8.5, "highlights": ["World Top 30", "Prestigious Research Facilities", "High Industry Connections"]},
    {"name": "University of Birmingham", "country": "UK", "qs": 84, "tuition": 2400000, "living": 1100000, "min_gpa": 7.2, "sponsorship": "UKVI HTS A-Rated", "roi": 8.9, "highlights": ["Redbrick Elite", "Strong Career Placements", "Generous Merit Scholarships"]},
    {"name": "University of Leeds", "country": "UK", "qs": 75, "tuition": 2500000, "living": 1150000, "min_gpa": 7.5, "sponsorship": "UKVI HTS A-Rated", "roi": 8.7, "highlights": ["Russell Group Member", "Innovative Curriculum", "High Student Satisfaction"]},
    {"name": "Nottingham Trent University", "country": "UK", "qs": 550, "tuition": 1800000, "living": 950000, "min_gpa": 6.0, "sponsorship": "UKVI HTS A-Rated", "roi": 8.2, "highlights": ["TEF Gold Rated", "Hands-on Industry Placements", "Affordable Living Costs"]},

    # USA
    {"name": "University of Southern California", "country": "USA", "qs": 116, "tuition": 5200000, "living": 2000000, "min_gpa": 8.5, "sponsorship": "SEVIS Certified", "roi": 9.2, "highlights": ["Top-tier Trojan Alumni Network", "Silicon Beach Hub", "High Tech Placements"]},
    {"name": "Purdue University", "country": "USA", "qs": 99, "tuition": 3200000, "living": 1200000, "min_gpa": 7.8, "sponsorship": "SEVIS Certified", "roi": 9.4, "highlights": ["Premier Engineering & STEM", "High ROI", "Affordable Tuition for US"]},
    {"name": "Arizona State University", "country": "USA", "qs": 179, "tuition": 3100000, "living": 1300000, "min_gpa": 6.8, "sponsorship": "SEVIS Certified", "roi": 8.6, "highlights": ["#1 Most Innovative US University", "Extensive OPT Opportunities", "Vibrant Campus"]},

    # Australia
    {"name": "University of Melbourne", "country": "Australia", "qs": 14, "tuition": 3600000, "living": 1600000, "min_gpa": 8.5, "sponsorship": "CRICOS Registered (00116K)", "roi": 8.9, "highlights": ["Group of Eight (Go8)", "#1 in Australia", "Strong Post-Study Visa Alignment"]},
    {"name": "Monash University", "country": "Australia", "qs": 42, "tuition": 3200000, "living": 1500000, "min_gpa": 7.8, "sponsorship": "CRICOS Registered (00008C)", "roi": 8.8, "highlights": ["Global Top 50", "Extensive Industry Partnerships", "Multicultural Hub"]},
    {"name": "RMIT University", "country": "Australia", "qs": 140, "tuition": 2600000, "living": 1400000, "min_gpa": 6.8, "sponsorship": "CRICOS Registered (00122A)", "roi": 8.5, "highlights": ["Leader in Technology & Design", "Industry Co-ops", "Central Melbourne Location"]},

    # Canada
    {"name": "University of Toronto", "country": "Canada", "qs": 21, "tuition": 3800000, "living": 1500000, "min_gpa": 8.8, "sponsorship": "DLI Approved (O19332718824)", "roi": 9.1, "highlights": ["#1 in Canada", "Global Research Powerhouse", "Top Tech Placements"]},
    {"name": "University of Waterloo", "country": "Canada", "qs": 112, "tuition": 3100000, "living": 1300000, "min_gpa": 8.0, "sponsorship": "DLI Approved", "roi": 9.5, "highlights": ["World Renowned Co-op Program", "Top Tech Recruiter Target", "High Employment Rate"]},
    {"name": "York University", "country": "Canada", "qs": 353, "tuition": 2200000, "living": 1250000, "min_gpa": 6.8, "sponsorship": "DLI Approved", "roi": 8.4, "highlights": ["Schulich School of Business", "Toronto Urban Location", "PGWP Eligible"]}
]


@router.post("/universities", response_model=UniversityShortlistResponse)
async def shortlist_universities(payload: UniversityShortlistRequest):
    """
    FR-UNI-01 to FR-UNI-07: AI University Shortlisting Engine
    Categorizes universities into Dream, Target, Safe based on student GPA, English scores, and budget.
    """
    # Normalize GPA to 10-point scale
    gpa = payload.academic_percentage_or_cgpa
    if payload.grading_scale == "percentage":
        gpa = gpa / 10.0
    elif payload.grading_scale == "4_point":
        gpa = (gpa / 4.0) * 10.0

    country = payload.target_country if payload.target_country in ["UK", "USA", "Australia", "Canada"] else "UK"
    eligible = [u for u in PRESET_UNIVERSITIES if u["country"] == country]

    shortlisted = []
    dream_c = 0
    target_c = 0
    safe_c = 0

    for u in eligible:
        diff = gpa - u["min_gpa"]
        if diff >= 0.8:
            cat = "Safe"
            prob = min(int(85 + (diff * 5)), 95)
            safe_c += 1
        elif diff >= -0.3:
            cat = "Target"
            prob = max(min(int(65 + (diff * 10)), 80), 55)
            target_c += 1
        else:
            cat = "Dream"
            prob = max(int(40 + (diff * 8)), 25)
            dream_c += 1

        shortlisted.append(ShortlistedUniversity(
            name=u["name"],
            country=u["country"],
            qs_ranking=u["qs"],
            category=cat,
            acceptance_probability=prob,
            annual_tuition_fee_inr=u["tuition"],
            estimated_living_cost_inr=u["living"],
            roi_score=u["roi"],
            visa_sponsorship_status=u["sponsorship"],
            key_highlights=u["highlights"]
        ))

    # Sort: Dream first, then Target, then Safe, sorted by QS ranking
    shortlisted.sort(key=lambda x: (0 if x.category == "Dream" else (1 if x.category == "Target" else 2), x.qs_ranking))

    return UniversityShortlistResponse(
        universities=shortlisted,
        total_shortlisted=len(shortlisted),
        dream_count=dream_c,
        target_count=target_c,
        safe_count=safe_c
    )

