"""Reproducible SPECIMEN fixtures; never real personal/official documents."""

import io
from PIL import Image, ImageDraw, ImageFont, ImageFilter

CASES = {
    "marksheet_12": (
        "SPECIMEN MARKSHEET\nStudent Name: Asha Sharma\nInstitution: Example School\nPassing Year: 2021\nObtained Marks: 391\nMaximum Marks: 500\nPercentage: 78.20%\nSubject | Maximum | Obtained\nEnglish | 100 | 80\nMath | 100 | 79",
        {
            "fullName": "Asha Sharma",
            "obtainedMarks": "391",
            "maximumMarks": "500",
            "percentage": "78.20",
        },
    ),
    "degree": (
        "SPECIMEN DEGREE CERTIFICATE\nStudent Name: Ravi Kumar\nUniversity: Example University\nQualification: Bachelor of Science\nAward Date: 2024-06-20",
        {"fullName": "Ravi Kumar", "qualification": "Bachelor of Science"},
    ),
    "ielts_trf": (
        "SPECIMEN IELTS REPORT\nCandidate Name: Asha Sharma\nTest Date: 2026-01-15\nOverall Band: 7.5\nListening: 8.0\nReading: 7.5\nWriting: 7.0\nSpeaking: 7.0",
        {"overall": "7.5", "writing": "7.0"},
    ),
    "pte_score": (
        "SPECIMEN PTE ACADEMIC\nCandidate Name: Asha Sharma\nOverall Score: 72\nListening: 70\nReading: 73\nWriting: 72\nSpeaking: 74",
        {"overall": "72"},
    ),
    "toefl_score": (
        "SPECIMEN TOEFL\nCandidate Name: Asha Sharma\nTotal Score: 104\nReading: 27\nListening: 26\nSpeaking: 25\nWriting: 26",
        {"overall": "104"},
    ),
    "duolingo": (
        "SPECIMEN DUOLINGO ENGLISH TEST\nCandidate Name: Asha Sharma\nOverall Score: 125",
        {"overall": "125"},
    ),
    "resume": (
        "SPECIMEN RESUME\nFull Name: Asha Sharma\nEmail: asha@example.test\nPhone: +14165550123\nSkills\nPython, SQL\nEducation\nExample University - BSc\nExperience\nExample Company - Analyst",
        {"fullName": "Asha Sharma", "email": "asha@example.test"},
    ),
    "experience_letter": (
        "SPECIMEN EMPLOYMENT CERTIFICATE\nEmployee Name: Ravi Kumar\nOrganization: Example Company\nDesignation: Analyst\nStart Date: 2023-01-01\nEnd Date: 2025-01-01",
        {"organization": "Example Company"},
    ),
    "bank_statement": (
        "SPECIMEN BANK STATEMENT\nAccount Holder: Asha Sharma\nBank Name: Example Bank\nAccount Number: 123456789012\nCurrency: INR\nOpening Balance: 1000.00\nTotal Credits: 200.00\nTotal Debits: 50.00\nClosing Balance: 1150.00\nDate | Description | Debit | Credit | Balance\n2026-01-01 | TEST deposit | 0 | 200 | 1200",
        {"closingBalance": "1150.00", "accountNumber": "****9012"},
    ),
    "loan_letter": (
        "SPECIMEN LOAN SANCTION LETTER\nApplicant Name: Ravi Kumar\nLoan Amount: 200000.00\nCurrency: INR\nSanction Date: 2026-01-01",
        {"loanAmount": "200000.00"},
    ),
    "offer_letter": (
        "SPECIMEN UNIVERSITY OFFER LETTER\nStudent Name: Asha Sharma\nUniversity: Example University\nCourse: Master of Computing\nIntake: September 2027\nTuition Fee: 20000.00\nCurrency: CAD",
        {"course": "Master of Computing"},
    ),
    "visa_refusal": (
        "SPECIMEN VISA REFUSAL LETTER\nApplicant Name: Ravi Kumar\nDecision Date: 2026-01-01\nRefusal Reasons: Required evidence was not supplied.",
        {"refusalReasons": "Required evidence was not supplied."},
    ),
    "passport": (
        "SPECIMEN PASSPORT\nFull Name: ANNA MARIA ERIKSSON\nPassport Number: L898902C3\nDate of Birth: 1974-08-12\nNationality: UTO\nP<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10",
        {"passportNumber": "L898902C3"},
    ),
    "unknown": (
        "SPECIMEN supporting note\nThe blue rectangle measures fourteen units.",
        {},
    ),
}


def image_fixture(text, variation="clear"):
    image = Image.new("RGB", (1800, max(2200,len(text.splitlines())*66+200)), "white")
    draw = ImageDraw.Draw(image)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 38)
    except OSError:
        font = ImageFont.load_default(size=38)
    draw.multiline_text((80, 70), text, fill="black", font=font, spacing=28)
    if variation == "blurred":
        image = image.filter(ImageFilter.GaussianBlur(3))
    if variation == "rotated":
        image = image.rotate(90, expand=True)
    if variation == "skewed":
        image = image.rotate(4, expand=True, fillcolor="white")
    if variation == "low_resolution":
        image = image.resize((450, 550))
    output = io.BytesIO()
    image.save(output, format="PNG")
    image.close()
    return output.getvalue()


def pdf_fixture(text, white=False, links=None):
    # Real searchable PDF; optional inert URI metadata, no fetched resources.
    commands = [("1 g " if white else "") + "BT /F1 12 Tf 40 780 Td"]
    for i, line in enumerate(text.splitlines()):
        if i:
            commands.append("0 -22 Td")
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        commands.append("(" + escaped + ") Tj")
    commands.append("ET")
    stream = "\n".join(commands)
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        "<< /Length "
        + str(len(stream.encode("ascii")))
        + " >>\nstream\n"
        + stream
        + "\nendstream",
    ]
    if links:
        objects[2] = objects[2][:-2] + '/Annots [' + ' '.join(f'{6+i} 0 R' for i in range(len(links))) + '] >>'
        for link in links:
            uri = link.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
            objects.append('<< /Type /Annot /Subtype /Link /Rect [40 760 200 780] /A << /S /URI /URI (' + uri + ') >> >>')
    output = "%PDF-1.4\n"
    offsets = []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(output.encode("ascii")))
        output += f"{i} 0 obj\n{obj}\nendobj\n"
    xref = len(output.encode("ascii"))
    output += (
        f"xref\n0 {len(objects)+1}\n0000000000 65535 f \n"
        + "".join(f"{o:010d} 00000 n \n" for o in offsets)
        + f"trailer\n<< /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n"
    )
    return output.encode("ascii")


def docx_fixture():
    from docx import Document

    document = Document()
    for line in CASES["resume"][0].splitlines():
        document.add_paragraph(line)
    table = document.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Project"
    table.rows[0].cells[1].text = "Tools"
    cells = table.add_row().cells
    cells[0].text = "SPECIMEN data project"
    cells[1].text = "Python"
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


COMPLETENESS_SUMMARY = [
    'Product engineer building reliable services for distributed teams.',
    'Experienced with Python, PostgreSQL and audited delivery workflows.',
    'Maintains accessible interfaces and carefully documented release procedures.',
    'Final summary line preserves the complete printed narrative.',
]
COMPLETENESS_RESPONSIBILITIES = [
    'Developed customer-facing services using', 'Python, SQL, and React.',
    'Implemented delivery controls covering testing,', 'reviews, and accessibility.',
    'Managed release procedures across shared services,', 'with monitored rollback and recovery controls.',
]
COMPLETENESS_PROJECTS = [
    'Example Scheduler', '- Delivered planning and reporting tools for 120+ teams,',
    'including audited schedules and published release notes.',
    '- Created Example Shop (100+) with supported printed claims.',
]


def complete_resume_fixture():
    return pdf_fixture('\n'.join([
        'Nora Example', 'Software Engineer', 'Harbortown, Region | nora@example.test | 9876543210',
        'SUMMARY', *COMPLETENESS_SUMMARY,
        'EDUCATION', 'Example University 08 2020 - 06 2022', 'MSc- CGPA - 8.15 Lakeside, Country',
        'Example College 07 2017 - 05 2020', 'BSc- Percentage - 76% Hilltown, Region',
        'SKILLS', 'Python, React, SQL', 'REACT, Python, Docker',
        'EXPERIENCE', 'Company: Example Systems', 'Role: Software Engineer', '12 2022 - Present',
        '- '+COMPLETENESS_RESPONSIBILITIES[0], COMPLETENESS_RESPONSIBILITIES[1],
        '- '+COMPLETENESS_RESPONSIBILITIES[2], COMPLETENESS_RESPONSIBILITIES[3],
        '- '+COMPLETENESS_RESPONSIBILITIES[4], COMPLETENESS_RESPONSIBILITIES[5],
        'PROJECTS', *COMPLETENESS_PROJECTS,
        'TECHNOLOGIES USED', 'Backend: Python, SQL', 'Frontend: React, TypeScript',
    ]))


def cbse_image_fixture():
    """Entirely fictional bordered bilingual academic form with explicit maxima."""
    image=Image.new('RGB',(2300,1700),'white');draw=ImageDraw.Draw(image)
    font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',34)
    hindi=ImageFont.truetype('C:/Windows/Fonts/Nirmala.ttc',34)
    for y,text in [(40,'SPECIMEN - NOT AN OFFICIAL DOCUMENT'),(100,'CENTRAL BOARD OF SECONDARY EDUCATION'),(160,'MARKS STATEMENT'),(220,'SECONDARY SCHOOL EXAMINATION, 2020'),(290,'Name of Mira Example'),(350,'Roll No. 1234567'),(410,"Mother's Name: Ria Example"),(470,"Father's / Guardian's Name: Ari Example"),(530,'Date of Birth: 02/10/2004 02ND OCTOBER TWO THOUSAND FOUR'),(590,'School 12345-Example School')]:
        draw.text((70,y),text,fill='black',font=font)
    draw.text((1650,160),'अंक विवरण',fill='black',font=hindi)
    xs=[70,220,750,1000,1260,1440,1880,2090,2250]
    for x in xs:draw.line((x,700,x,1120),fill='black',width=2)
    for y in [700,810,910,1010,1120]:draw.line((70,y,2250,y),fill='black',width=2)
    labels=['CODE','SUBJECT','THEORY','IA','TOTAL','IN WORDS','GRADE','MAXIMUM']
    for i,text in enumerate(labels):draw.text((xs[i]+8,735),text,fill='black',font=font)
    rows=[['101','ENGLISH','061','017','078','SEVENTY EIGHT','B2','100'],['041','MATHEMATICS','072','018','090','NINETY','A1','100'],['086','SCIENCE','055','019','074','SEVENTY FOUR','B1','100']]
    for j,cells in enumerate(rows):
        for i,value in enumerate(cells):draw.text((xs[i]+8,840+j*100),value,fill='black',font=font)
    draw.text((70,1200),'Abbreviations: IA Internal Assessment',fill='black',font=font)
    draw.text((70,1260),'Result: PASS',fill='black',font=font)
    output=io.BytesIO();image.save(output,format='PNG');image.close();return output.getvalue()


def multicolumn_resume_fixture():
    # Deliberately draw one skills column after the employment heading in PDF stream order.
    segments = [
        (180,780,'Nora Example'),(180,762,'Software Engineer'),
        (40,744,'Exampletown, Region | nora@example.test | 9876543210'),
        (40,720,'EDUCATION'),(40,700,'Example University 08 2019 - 06 2021'),(40,684,'MCA- CGPA - 8.10'),
        (40,660,'SKILLS'),(55,644,'Python, React'),(55,628,'PostgreSQL, Docker'),
        (40,590,'EXPERIENCE'),
        (300,644,'Node.js, NestJS'),(300,628,'MongoDB, Kubernetes'),(300,612,'REACT, Python'),
        (40,570,'Example Systems 12 2021 - Present'),(40,552,'Software Engineer Exampletown, Region'),
        (55,534,'- Developed a scheduling tool handling 200 requests.'),(70,518,'Integrated audited release controls.'),
        (40,490,'Company: Example Labs'),(40,472,'Role: Analyst'),(40,456,'01 2020 - 06 2021'),
        (55,440,'- Built reporting workflows for 12 teams.'),
        (40,414,'PROJECTS'),(40,396,'Example Scheduler'),(55,378,'- Preserved 200+ recorded test requests without inventing claims.'),
        (40,350,'TECHNOLOGIES USED'),(55,332,'Backend: Node.js, Python'),(55,314,'Frontend: React, TypeScript'),
    ]
    commands=[]
    for x,y,text in segments:
        text=text.replace('\\','\\\\').replace('(','\\(').replace(')','\\)')
        commands.append(f'BT /F1 11 Tf {x} {y} Td ({text}) Tj ET')
    stream='\n'.join(commands)
    objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
             '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
             '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',f'<< /Length {len(stream)} >>\nstream\n{stream}\nendstream']
    output='%PDF-1.4\n';offsets=[]
    for i,obj in enumerate(objects,1):
        offsets.append(len(output.encode('ascii')));output+=f'{i} 0 obj\n{obj}\nendobj\n'
    xref=len(output.encode('ascii'));output+='xref\n0 6\n0000000000 65535 f \n'+''.join(f'{o:010d} 00000 n \n' for o in offsets)+f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'
    return output.encode('ascii')
