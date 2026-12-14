"""First-use synthetic evaluation layouts, added after parser development.

These are not independent real-world samples. Do not tune the parser to this file
and continue to call it held-out. Retain failures and promote to development on reuse.
"""

EVALUATION = {
    "transcript_unseen": (
        "SPECIMEN ACADEMIC RECORD\nUniversity: SPECIMEN Northern Institute\nName of Student: Noor Specimen\nQualification: Bachelor of Engineering\nSemester: 6\nCourse Title | Credits | Grade Point\nComputing | 4 | 8.0\nEthics | 2 | 9.0\nCGPA: 8.4",
        {"fullName": "Noor Specimen", "cgpa": "8.4"},
    ),
    "marksheet_stacked": (
        "SPECIMEN MARKSHEET\nName of Student\nNoor Specimen\nRoll Number\nSPECIMEN-919\nSubject | Maximum Marks | Obtained Marks\nBiology | 100 | 82\nHistory | 100 | 76\nObtained Marks: 158\nMaximum Marks: 200",
        {
            "fullName": "Noor Specimen",
            "rollNumber": "SPECIMEN-919",
            "obtainedMarks": "158",
        },
    ),
    "bank_decimal_comma": (
        "SPECIMEN BANK STATEMENT\nAccount Holder: Noor Specimen\nBank: SPECIMEN Continental Bank\nNumber Format: decimal comma and dot grouping\nClosing Balance: 1.250,50\nCurrency: EUR\nDate | Description | Debit | Credit | Balance\n2026-11-01 | SPECIMEN deposit | 0,00 | 250,50 | 1.250,50",
        {"fullName": "Noor Specimen", "closingBalance": "1250.50"},
    ),
    "resume_unseen": (
        "SPECIMEN RESUME\nFull Name: Noor Specimen\nEmail: noor@example.test\nProfessional Experience\nResearch Engineer | SPECIMEN North\nMarch 2021 - February 2023\nBuilt reproducible experiments.\nSoftware Engineer | SPECIMEN South\nJanuary 2022 - December 2024\nBuilt reliable services.\nEducation\nBSc Mathematics | SPECIMEN College\n2016-08 - 2020-05\nTechnical Skills\nPython; Rust; SQL",
        {"fullName": "Noor Specimen", "email": "noor@example.test"},
    ),
    "offer_unseen": (
        "SPECIMEN OFFER LETTER\nApplicant Name: Noor Specimen\nUniversity: SPECIMEN West Institute\nCourse: MSc Data Engineering\nTuition Fee: USD 22,500.00\nAcceptance Deadline: 2027-04-15\nConditions: Verified final transcript required",
        {
            "course": "MSc Data Engineering",
            "tuitionFee": "22500.00",
            "acceptanceDeadline": "2027-04-15",
        },
    ),
}
