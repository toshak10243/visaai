"""Frozen synthetic evaluation specification. Do not tune extraction after evaluation.

120 development variants reuse known families; 80 new evaluation cases use eight
new templates. An agent-authored split is not a blinded independent real dataset.
"""
import io
from docx import Document
from intelligence_fixtures import CASES, pdf_fixture, image_fixture

EVALUATION_TEMPLATES = [
    ('academic', 'SPECIMEN UNIVERSITY TRANSCRIPT\nStudent particulars\nName of Student: {name}\nQualification: Bachelor of Applied Mathematics\nSemester: 4\nCGPA: 8.25\nSubject | Credits | Grade\nStatistics | 4 | A\nAnalysis | 3 | B', {'fullName':'{name}','cgpa':'8.25'}),
    ('financial', 'SPECIMEN BANK STATEMENT\nAccount Holder: {name}\nBank: SPECIMEN Harbor Credit\nCurrency: EUR\nOpening Balance: 2.000,00\nClosing Balance: 2.480,75\nTotal Credits: 500.00\nTotal Debits: 19.25', {'fullName':'{name}','closingBalance':'2480.75'}),
    ('ielts', 'SPECIMEN IELTS TEST REPORT\nCandidate Name\n{name}\nOverall Band: 6.5\nWriting: 6.0\nReading: 7.0\nSpeaking: 6.5\nListening: 6.5', {'fullName':'{name}','overall':'6.5','writing':'6.0'}),
    ('university', 'SPECIMEN ADMISSION LETTER\nApplicant Name: {name}\nUniversity: SPECIMEN Harbor Institute\nProgramme: Master of Environmental Policy\nTuition Fee: GBP 17,450.00\nConditions: Evidence of completed qualification required', {'fullName':'{name}','course':'Master of Environmental Policy','tuitionFee':'17450.00'}),
    ('employment', 'SPECIMEN EMPLOYMENT CERTIFICATE\nEmployee Name: {name}\nEmployer: SPECIMEN Laboratory\nPosition: Research Associate\nEmployment Start: 2021-09-01\nEmployment End: 2024-10-31', {'organization':'SPECIMEN Laboratory','jobTitle':'Research Associate'}),
    ('funding', 'SPECIMEN SCHOLARSHIP\nApplicant Name: {name}\nScholarship Amount: USD 4,800.00\nScholarship Provider: SPECIMEN Learning Fund\nCurrency: USD', {'fullName':'{name}','scholarshipAmount':'4800.00'}),
    ('immigration', 'SPECIMEN IMMIGRATION DECISION\nApplicant Name: {name}\nVisa Category: Study\nDecision Date: 2026-11-12\nRefusal Reasons: Financial evidence incomplete', {'fullName':'{name}','decisionDate':'2026-11-12'}),
    ('UNKNOWN', 'SPECIMEN unsupported handwritten-content placeholder\nThis typed note intentionally supplies no identity or academic labels.\nReference token {name}', {}),
]


def encode(text, index):
    if index % 10 == 0:
        return image_fixture(text, 'skewed' if index % 20 else 'clear'), 'image'
    if index % 2:
        document=Document()
        for line in text.splitlines():
            document.add_paragraph(line)
        output=io.BytesIO();document.save(output)
        return output.getvalue(),'docx'
    return pdf_fixture(text),'searchable-pdf'


def cases():
    known=list(CASES.items())
    for index in range(120):
        selected,(text,truth)=known[index%len(known)]
        name='Dev Specimen '+str(index)
        text=text.replace('Asha Sharma',name).replace('Ravi Kumar',name)
        truth={key:value.replace('Asha Sharma',name).replace('Ravi Kumar',name) for key,value in truth.items()}
        data,kind=encode(text,index)
        yield {'id':'development-'+str(index),'split':'development','selected':selected,'text':text,'truth':truth,'data':data,'format':kind,'classification':None}
    for index in range(80):
        classification,text,truth=EVALUATION_TEMPLATES[index%8]
        name='Eval Specimen '+str(index)
        text=text.format(name=name)
        data,kind=encode(text,index)
        yield {'id':'evaluation-'+str(index),'split':'heldout-synthetic','selected':'other','text':text,'truth':{key:value.format(name=name) for key,value in truth.items()},'data':data,'format':kind,'classification':classification}
