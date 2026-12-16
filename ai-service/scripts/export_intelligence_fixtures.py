"""Emit only generated SPECIMEN fixture bytes for local integration tests."""

import sys, io, json, base64
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
from intelligence_fixtures import CASES, pdf_fixture, image_fixture, docx_fixture
import pypdfium2 as pdfium
from PIL import Image

rows = []


def add(name, kind, mime, data, expect):
    rows.append(
        {
            "name": name,
            "type": kind,
            "mime": mime,
            "base64": base64.b64encode(data).decode(),
            "expect": expect,
        }
    )


from intelligence_fixtures import multicolumn_resume_fixture
from intelligence_fixtures import cbse_image_fixture
add('SPECIMEN-custody.pdf','passport','application/pdf',pdf_fixture('SPECIMEN EQUIPMENT CUSTODY\nCustodian: Mira Example\nAsset reference: DEMO-19'),{'field':'genericField1','value':'Mira Example','genericUnderstanding':True})
add('SPECIMEN-bilingual-cbse.png','marksheet_10','image/png',cbse_image_fixture(),{'field':'obtainedMarks','value':'242','method':'rapidocr','cbseAcademic':True})
from intelligence_fixtures import complete_resume_fixture, COMPLETENESS_SUMMARY, COMPLETENESS_RESPONSIBILITIES, COMPLETENESS_PROJECTS
add('complete-resume.pdf','resume','application/pdf',complete_resume_fixture(),{'field':'summary','value':'\n'.join(COMPLETENESS_SUMMARY),'method':'pdf-text','completeResume':True,'responsibilities':[' '.join(COMPLETENESS_RESPONSIBILITIES[i:i+2]) for i in range(0,6,2)],'projectLines':[line.lstrip('- ') for line in COMPLETENESS_PROJECTS]})
add('multicolumn-resume.pdf','resume','application/pdf',multicolumn_resume_fixture(),{'field':'location','value':'Exampletown, Region','method':'pdf-text','multicolumnResume':True})

add('unlabelled-resume.pdf', 'resume', 'application/pdf', pdf_fixture(
    'Morgan Example\nSoftware Engineer\nEDUCATION\nExample University 08 2022 - 06 2024\nMCA- CGPA - 8.20\nExample College 07 2019 - 05 2022\nBCA- Percentage -72%\nSKILLS\nPython, React\nEXPERIENCE\nCompany: Example Systems\nRole: Developer\n12 2023 - Present\nPROJECTS\nSample scheduling application',
    links=['https://example.test/portfolio']),
    {'field':'fullName','value':'Morgan Example','method':'pdf-text','unlabelledResume':True})


add(
    "scanned-marksheet.png",
    "marksheet_12",
    "image/png",
    image_fixture(CASES["marksheet_12"][0]),
    {"field": "obtainedMarks", "value": "391", "method": "rapidocr"},
)
add(
    "passport.png",
    "passport",
    "image/png",
    image_fixture(CASES["passport"][0]),
    {"field": "passportNumber", "value": "L898902C3", "method": "rapidocr"},
)
add(
    "resume.docx",
    "resume",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    docx_fixture(),
    {"field": "email", "value": "asha@example.test", "method": "docx-text"},
)
add(
    "bank.pdf",
    "bank_statement",
    "application/pdf",
    pdf_fixture(CASES["bank_statement"][0]),
    {"field": "accountNumber", "value": "****9012", "method": "pdf-text"},
)
from hardening_fixtures import RESUME
from docx import Document

resume_doc = Document()
for line in RESUME.splitlines():
    resume_doc.add_paragraph(line)
resume_bytes = io.BytesIO()
resume_doc.save(resume_bytes)
add(
    "resume-nested.docx",
    "resume",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    resume_bytes.getvalue(),
    {
        "field": "email",
        "value": "mira@example.test",
        "method": "docx-text",
        "nested": True,
    },
)
add(
    "ielts.pdf",
    "ielts_trf",
    "application/pdf",
    pdf_fixture(CASES["ielts_trf"][0]),
    {"field": "overall", "value": "7.5", "method": "pdf-text"},
)
first = pdfium.PdfDocument(pdf_fixture(CASES["marksheet_12"][0]))
b = io.BytesIO()
with Image.open(io.BytesIO(image_fixture(CASES["ielts_trf"][0]))) as im:
    im.save(b, format="PDF")
second = pdfium.PdfDocument(b.getvalue())
merged = pdfium.PdfDocument.new()
try:
    merged.import_pages(first)
    merged.import_pages(second)
    out = io.BytesIO()
    merged.save(out)
    add(
        "hybrid.pdf",
        "transcript",
        "application/pdf",
        out.getvalue(),
        {"methods": ["pdf-text", "rapidocr"]},
    )
finally:
    merged.close()
    first.close()
    second.close()
# Additional Phase 4.3 formats, still entirely synthetic.
word_scan = Document()
word_scan.add_picture(io.BytesIO(image_fixture('SPECIMEN MARKSHEET\nStudent Name: Embedded Specimen\nObtained Marks: 81\nMaximum Marks: 100')))
word_bytes = io.BytesIO();word_scan.save(word_bytes)
add('embedded-scan.docx','marksheet_12','application/vnd.openxmlformats-officedocument.wordprocessingml.document',word_bytes.getvalue(),{'field':'obtainedMarks','value':'81','methods':['docx-text','rapidocr'],'embeddedPreview':2})
print(json.dumps(rows))
