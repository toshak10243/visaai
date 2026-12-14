"""New SPECIMEN layouts, separate from the original parser-development fixtures."""

RESUME = """SPECIMEN RESUME
Full Name: Mira Specimen
Email: mira@example.test
Education
Institution: Specimen College
Qualification: BSc Computer Science
2014-07 - 2017-06
Institution: Specimen Institute
Qualification: MSc Analytics
2017-07 - 2019-06
Work Experience
Company: Specimen Alpha
Job Title: Data Analyst
Jan 2020 - Dec 2022
Built reporting pipelines.
Company: Specimen Beta
Job Title: Part-time Developer
Jan 2021 - Dec 2023
Developed Python services.
Skills
Python, SQL, TypeScript
Projects
SPECIMEN study dashboard
Certifications
SPECIMEN data certificate
Awards
SPECIMEN teamwork award
Languages
English, Hindi"""

CASES_41 = {
    "marksheet_cbse": (
        "SPECIMEN CBSE STATEMENT OF MARKS\nStudent Name: Mira Specimen\nBoard: SPECIMEN CBSE\nRoll No: TEST-812\nSubject | Maximum Marks | Obtained Marks\nPhysics | 100 | 88\nChemistry | 100 | 85\nObtained Marks: 173\nMaximum Marks: 200",
        {"fullName": "Mira Specimen", "obtainedMarks": "173"},
    ),
    "transcript_semester": (
        "SPECIMEN UNIVERSITY TRANSCRIPT\nStudent Name: Mira Specimen\nSemester 3\nSubject | Credits | Grade Point\nDatabases | 4 | 8.5\nStatistics | 3 | 9.0\nCGPA: 8.7\nGrading Scale: 10",
        {"cgpa": "8.7"},
    ),
    "bank_indian": (
        "SPECIMEN BANK STATEMENT\nAccount Holder: Mira Specimen\nBank: SPECIMEN Bank\nA/C No: 1234 5678 9012\nCurrency: INR\nOpening Balance: 1,25,000.50\nTotal Credits: 20,000.00\nTotal Debits: 5,000.00\nClosing Balance: 1,40,000.50\nDate | Description | Debit | Credit | Balance\n2026-10-01 | SPECIMEN salary | 0 | 20000 | 145000.50",
        {"closingBalance": "140000.50"},
    ),
    "loan_scholarship": (
        "SPECIMEN SCHOLARSHIP AWARD\nApplicant Name: Mira Specimen\nScholarship Provider: SPECIMEN Foundation\nScholarship Amount: 25000.00\nCurrency: USD\nConditions: Maintain academic standing",
        {"scholarshipAmount": "25000.00"},
    ),
    "employment_reference": (
        "SPECIMEN EXPERIENCE LETTER\nEmployee Name: Mira Specimen\nEmployer: SPECIMEN Research\nPosition: Research Associate\nEmployment Start: 2022-04-01\nEmployment End: 2024-03-31",
        {"organization": "SPECIMEN Research", "jobTitle": "Research Associate"},
    ),
    "offer_conditions": (
        "SPECIMEN ADMISSION LETTER\nApplicant Name: Mira Specimen\nUniversity: SPECIMEN Institute\nProgramme: MSc Applied Computing\nIntake: September 2027\nTuition Fee: 18000.00\nCurrency: GBP\nOffer Conditions: Final degree certificate required",
        {"course": "MSc Applied Computing", "tuitionFee": "18000.00"},
    ),
    "immigration_decision": (
        "SPECIMEN IMMIGRATION DECISION\nApplicant Name: Mira Specimen\nApplication Reference: SPECIMEN-DEC-23\nDecision Date: 2026-11-05\nRefusal Reasons: SPECIMEN incomplete supporting evidence",
        {"applicationReference": "SPECIMEN-DEC-23"},
    ),
    "resume_nested": (
        RESUME,
        {"fullName": "Mira Specimen", "email": "mira@example.test"},
    ),
    "ielts_layout_b": (
        "SPECIMEN IELTS TEST REPORT\nCandidate Name: Mira Specimen\nOverall Score: 7.0\nListening: 7.5\nReading: 7.0\nWriting: 6.5\nSpeaking: 7.0",
        {"overall": "7.0", "writing": "6.5"},
    ),
    "pte_layout_b": (
        "SPECIMEN PTE ACADEMIC SCORE REPORT\nCandidate Name: Mira Specimen\nOverall Score: 68\nListening: 65\nReading: 69\nWriting: 66\nSpeaking: 72",
        {"overall": "68"},
    ),
    "toefl_layout_b": (
        "SPECIMEN TOEFL SCORE REPORT\nCandidate Name: Mira Specimen\nTotal Score: 100\nReading: 25\nListening: 26\nSpeaking: 24\nWriting: 25",
        {"overall": "100"},
    ),
    "duolingo_layout_b": (
        "SPECIMEN DUOLINGO ENGLISH TEST\nCandidate Name: Mira Specimen\nOverall Score: 120\nTest Date: 2026-10-08",
        {"overall": "120"},
    ),
}


def camera_fixture(data, variant):
    import cv2, numpy as np, io
    from PIL import Image

    with Image.open(io.BytesIO(data)) as im:
        a = np.asarray(im.convert("RGB")).copy()
    h, w = a.shape[:2]
    if variant == "perspective":
        dest = np.float32([[120, 90], [w - 180, 20], [w - 40, h - 110], [40, h - 20]])
        matrix = cv2.getPerspectiveTransform(
            np.float32([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]]), dest
        )
        a = cv2.warpPerspective(a, matrix, (w, h), borderValue=(65, 65, 65))
    elif variant == "shadow":
        a = np.uint8(np.clip(a * np.linspace(0.35, 1, w)[None, :, None], 0, 255))
    elif variant == "glare":
        cv2.ellipse(a, (w // 2, h // 3), (200, 180), 0, 0, 360, (255, 255, 255), -1)
    elif variant == "cropped":
        a = a[100 : h - 100, 180 : w - 100]
    output = io.BytesIO()
    Image.fromarray(a).save(output, format="PNG")
    return output.getvalue()


def hindi_fixture():
    import io
    from PIL import Image, ImageDraw, ImageFont

    text = "SPECIMEN\n\u0905\u0902\u0915\u0924\u093e\u0932\u093f\u0915\u093e\n\u0928\u093e\u092e: \u092e\u0940\u0930\u093e \u0936\u0930\u094d\u092e\u093e\n\u0915\u0941\u0932 \u0905\u0902\u0915: \u096a\u0968\u0966\n\u092a\u0942\u0930\u094d\u0923\u093e\u0902\u0915: \u096b\u0966\u0966"
    image = Image.new("RGB", (1600, 1500), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype("C:/Windows/Fonts/Nirmala.ttc", 48)
    draw.multiline_text((100, 100), text, font=font, fill="black", spacing=25)
    output = io.BytesIO()
    image.save(output, format="PNG")
    return output.getvalue(), text


def column_resume_fixture():
    import io
    from PIL import Image, ImageDraw, ImageFont

    left = "SPECIMEN RESUME\nFull Name: Mira Specimen\nWork Experience\nCompany: Specimen Alpha\nJob Title: Data Analyst\nJan 2020 - Dec 2022\nBuilt Python pipelines."
    right = "Education\nInstitution: Specimen College\nQualification: BSc Computing\n2014-07 - 2017-06\nInstitution: Specimen Institute\nQualification: MSc Analytics\n2017-07 - 2019-06\nSkills\nPython, SQL"
    im = Image.new("RGB", (2000, 1800), "white")
    draw = ImageDraw.Draw(im)
    font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 32)
    draw.multiline_text((80, 100), left, font=font, fill="black", spacing=28)
    draw.multiline_text((1100, 100), right, font=font, fill="black", spacing=28)
    output = io.BytesIO()
    im.save(output, format="PNG")
    return output.getvalue(), left + "\n" + right
