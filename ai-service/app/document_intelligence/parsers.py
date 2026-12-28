"""Conservative label-based parsers with original evidence and Decimal validation."""

import re
import unicodedata
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from .contracts import ExtractedField, Finding, Source

# Shared keys do not imply equivalent grading systems or issuer verification.
LABELS = {
    "fullName": r"(?:नाम|विद्यार्थी का नाम|name\s+of\s+(?:student|candidate|applicant)|student(?:\s+name)?|candidate(?:\s+name)?|full\s+name|name|account\s+holder|applicant(?:\s+name)?|employee(?:\s+name)?)",
    "dateOfBirth": r"(?:date\s+of\s+birth|dob)",
    "passportNumber": r"(?:passport\s*(?:number|no\.?))",
    "surname": r"surname",
    "givenNames": r"given\s+names?",
    "placeOfBirth": r"place\s+of\s+birth",
    "placeOfIssue": r"place\s+of\s+issue",
    "issuingAuthority": r"issuing\s+authority",
    "nationality": r"nationality",
    "issuingCountry": r"issuing\s+country",
    "issueDate": r"(?:date\s+of\s+issue|issue\s+date)",
    "expiryDate": r"(?:date\s+of\s+expiry|expiry\s+date|valid\s+until)",
    "institution": r"(?:institution|school|college)",
    "university": r"(?:university|awarding\s+university)",
    "board": r"(?:board|examination\s+board)",
    "qualification": r"(?:qualification|degree|award)",
    "specialization": r"(?:specialization|major)",
    "course": r"(?:course|programme|program)",
    "rollNumber": r"roll\s*(?:number|no\.?)",
    "enrollmentNumber": r"(?:enrol[l]?ment|registration)\s*(?:number|no\.?)",
    "passingYear": r"(?:passing\s+year|year\s+of\s+passing|examination\s+year)",
    "awardDate": r"award\s+date",
    "obtainedMarks": r"(?:कुल अंक|प्राप्तांक|total\s+obtained(?:\s+marks)?|obtained\s+marks|marks\s+obtained)",
    "maximumMarks": r"(?:पूर्णांक|maximum\s+marks|total\s+maximum|maximum\s+total)",
    "percentage": r"(?:percentage|percent)",
    "cgpa": r"cgpa",
    "sgpa": r"sgpa",
    "academicSession": r"academic\s+(?:session|year)|session",
    "division": r"division|class\s+awarded",
    "backlogs": r"(?:number\s+of\s+)?backlogs?(?:\s+count)?",
    "branch": r"branch(?:\s+name)?",
    "compensation": r"(?:gross\s+salary|annual\s+salary|compensation|stipend)",
    "compensationPeriod": r"(?:salary|compensation|stipend)\s+(?:period|frequency)",
    "sponsorshipAmount": r"sponsorship\s+amount",
    "feePaid": r"(?:fee|fees)\s+paid|payment\s+amount",
    "gradingScale": r"(?:grading\s+scale|cgpa\s+scale)",
    "semester": r"semester",
    "credits": r"(?:credits|credits\s+earned)",
    "result": r"result",
    "testDate": r"test\s+date",
    "candidateNumber": r"candidate\s*(?:number|no\.?)",
    "reportReference": r"(?:trf|report|registration|certificate)\s*(?:number|reference|no\.?)",
    "overall": r"(?:overall(?:\s+(?:band|score))?|total\s+score)",
    "listening": r"listening",
    "reading": r"reading",
    "speaking": r"speaking",
    "writing": r"writing",
    "email": r"(?:email|e-mail)",
    "phone": r"(?:phone|mobile|telephone)",
    "location": r"location",
    "summary": r"(?:summary|professional\s+summary)",
    "organization": r"(?:organization|company|employer)",
    "jobTitle": r"(?:designation|job\s+title|position)",
    "startDate": r"(?:start\s+date|employment\s+start)",
    "endDate": r"(?:end\s+date|employment\s+end)",
    "employmentType": r"employment\s+type",
    "bankName": r"(?:bank|bank\s+name)",
    "accountNumber": r"(?:account\s*(?:number|no\.?)|a/?c\s*(?:number|no\.?))",
    "statementStart": r"(?:statement\s+start|period\s+from)",
    "statementEnd": r"(?:statement\s+end|period\s+to)",
    "currency": r"currency",
    "openingBalance": r"opening\s+balance",
    "closingBalance": r"closing\s+balance",
    "totalCredits": r"total\s+credits",
    "totalDebits": r"total\s+debits",
    "loanAmount": r"(?:loan\s+amount|sanctioned\s+amount)",
    "sanctionDate": r"sanction\s+date",
    "sponsorName": r"sponsor\s+name",
    "relationship": r"relationship",
    "scholarshipAmount": r"scholarship\s+amount",
    "provider": r"(?:scholarship\s+provider|lender)",
    "intake": r"intake",
    "tuitionFee": r"tuition\s+fee",
    "depositAmount": r"deposit(?:\s+amount)?",
    "applicationReference": r"application\s*(?:reference|number|no\.?)",
    "offerDate": r"offer\s+date",
    "acceptanceDeadline": r"acceptance\s+deadline",
    "offerConditions": r"(?:offer\s+conditions|conditions)",
    "visaCategory": r"visa\s+category",
    "decisionDate": r"decision\s+date",
    "destination": r"(?:destination|country)",
    "refusalReasons": r"refusal\s+reasons",
    "author": r"(?:author|recommender)",
}
NUMERIC = {
    "obtainedMarks",
    "maximumMarks",
    "percentage",
    "cgpa",
    "sgpa",
    "backlogs",
    "compensation",
    "sponsorshipAmount",
    "feePaid",
    "gradingScale",
    "credits",
    "overall",
    "listening",
    "reading",
    "speaking",
    "writing",
    "openingBalance",
    "closingBalance",
    "totalCredits",
    "totalDebits",
    "loanAmount",
    "scholarshipAmount",
    "tuitionFee",
    "depositAmount",
}
DATE_KEYS = {
    "dateOfBirth",
    "issueDate",
    "expiryDate",
    "awardDate",
    "testDate",
    "startDate",
    "endDate",
    "statementStart",
    "statementEnd",
    "sanctionDate",
    "offerDate",
    "acceptanceDeadline",
    "decisionDate",
}
GROUPS = {
    "passport": [
        "fullName",
        "surname",
        "givenNames",
        "placeOfBirth",
        "placeOfIssue",
        "issuingAuthority",
        "passportNumber",
        "dateOfBirth",
        "nationality",
        "issuingCountry",
        "issueDate",
        "expiryDate",
    ],
    "academic": [
        "fullName",
        "institution",
        "university",
        "board",
        "qualification",
        "specialization",
        "rollNumber",
        "enrollmentNumber",
        "passingYear",
        "awardDate",
        "obtainedMarks",
        "maximumMarks",
        "percentage",
        "cgpa",
        "sgpa",
        "academicSession",
        "division",
        "backlogs",
        "gradingScale",
        "semester",
        "credits",
        "result",
    ],
    "english": [
        "fullName",
        "candidateNumber",
        "reportReference",
        "testDate",
        "overall",
        "listening",
        "reading",
        "speaking",
        "writing",
        "expiryDate",
    ],
    "resume": ["fullName", "email", "phone", "location", "summary"],
    "employment": [
        "fullName",
        "organization",
        "jobTitle",
        "startDate",
        "endDate",
        "issueDate",
        "employmentType",
        "compensation",
        "compensationPeriod",
        "currency",
    ],
    "financial": [
        "fullName",
        "bankName",
        "branch",
        "feePaid",
        "accountNumber",
        "statementStart",
        "statementEnd",
        "currency",
        "openingBalance",
        "closingBalance",
        "totalCredits",
        "totalDebits",
    ],
    "funding": [
        "fullName",
        "sponsorName",
        "sponsorshipAmount",
        "relationship",
        "provider",
        "loanAmount",
        "sanctionDate",
        "scholarshipAmount",
        "currency",
        "offerConditions",
    ],
    "university": [
        "fullName",
        "university",
        "institution",
        "course",
        "qualification",
        "intake",
        "startDate",
        "endDate",
        "tuitionFee",
        "feePaid",
        "currency",
        "depositAmount",
        "applicationReference",
        "offerDate",
        "acceptanceDeadline",
        "offerConditions",
    ],
    "immigration": [
        "fullName",
        "destination",
        "visaCategory",
        "issueDate",
        "expiryDate",
        "decisionDate",
        "applicationReference",
        "refusalReasons",
    ],
    "narrative": ["author", "institution", "organization", "issueDate"],
}
PATTERNS = {
    "passport": r"\bpassport\b|P<[A-Z<]{10}",
    "academic": r"अंकतालिका|अंक पत्र|\bmarksheet\b|\bmark\s*sheet\b|\btranscript\b|\bdegree\b|statement of marks|marks statement|secondary school examination",
    "ielts": r"\bIELTS\b",
    "pte": r"\bPTE(?: Academic)?\b",
    "toefl": r"\bTOEFL\b",
    "duolingo": r"\bDuolingo\b",
    "resume": r"\bresume\b|\bcurriculum vitae\b|\bprofessional summary\b",
    "employment": r"experience letter|employment certificate|internship certificate|appointment letter",
    "financial": r"bank statement|opening balance|closing balance",
    "funding": r"loan sanction|scholarship|sponsor declaration",
    "university": r"offer letter|admission letter|enrol[l]?ment confirmation",
    "immigration": r"visa refusal|visa category|immigration decision",
    "narrative": r"statement of purpose|letter of recommendation",
}


def decimal_value(value, locale=None):
    if value is None:
        return None
    # Accept explicit two-separator European grouping, but abstain on ambiguous 1,250 / 1.250 locales.
    text = (
        re.sub(
            r"^(?:INR|USD|CAD|AUD|GBP|EUR|AED|\u20b9|\u20ac|\u00a3|\$)\s*", "", str(value).strip(), flags=re.I
        )
        .rstrip("%")
        .strip()
    )
    if text.startswith('(') and text.endswith(')'):
        text = '-' + text[1:-1].strip()
    if locale == 'decimal-comma':
        if re.fullmatch(r'-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?', text):
            return Decimal(text.replace('.', '').replace(',', '.'))
        return None
    if "," in text:
        if re.fullmatch(r"-?\d{1,3}(?:\.\d{3})+,\d{2}", text):
            return Decimal(text.replace(".", "").replace(",", "."))
        if not (
            re.fullmatch(r"-?\d{1,3}(?:,\d{3})+(?:\.\d+)?", text)
            or re.fullmatch(r"-?\d{1,2}(?:,\d{2})+,\d{3}(?:\.\d+)?", text)
        ):
            return None
        text = text.replace(",", "")
    try:
        return Decimal(text) if re.fullmatch(r"-?\d+(?:\.\d+)?", text) else None
    except InvalidOperation:
        return None


def classify(text, selected):
    matches = {k: re.findall(v.replace(' ', r'\s*'), text, re.I) for k, v in PATTERNS.items()}
    # Many CVs start with a person's name, not the word "resume". Require
    # several independent section headings rather than trusting upload type.
    resume_sections = set(x.lower() for x in re.findall(
        r"(?im)^\s*(education|academic qualifications|experience|work experience|professional experience|employment|skills|technical skills|projects)\s*:?\s*$", text
    ))
    families = set('education' if x in ('education', 'academic qualifications') else
                   'employment' if x in ('experience', 'work experience', 'professional experience', 'employment') else
                   'skills' if x in ('skills', 'technical skills') else 'projects'
                   for x in resume_sections)
    if len(families) >= 3 and ('employment' in families or 'projects' in families):
        matches['resume'].extend(sorted(families))
    if re.search(r"\bacademic\s+record\b", text, re.I) and re.search(
        r"\b(?:cgpa|semester|qualification|credits)\b", text, re.I
    ):
        matches.setdefault("academic", []).append("academic record with academic context")
    hindi_marks_labels = re.findall(r"(?:कुल अंक|प्राप्तांक|पूर्णांक)", text)
    if len(set(hindi_marks_labels)) >= 2:
        matches.setdefault("academic", []).extend(hindi_marks_labels)
    # Compact degree titles require corroborating issuer/qualification/date
    # labels, not filename or upload-category inference.
    if re.search(r"\bdegree\s*certificate\b", text, re.I) and sum(bool(re.search(v,text,re.I)) for v in [r"university\s*:",r"qualification\s*:",r"award\s*date\s*:"]) >= 2:
        matches.setdefault('academic',[]).extend(['degree certificate','issuer/award field combination'])
    if re.search(r'\bacademic\s*transcript\b',text,re.I) and sum(bool(re.search(v,text,re.I)) for v in [r'student\s*name\s*:',r'institution\s*:',r'passing\s*year\s*:',r'subject.*(?:maximum|obtained|grade)'])>=2:
        matches.setdefault('academic',[]).extend(['academic transcript','corroborated academic labels'])
    ordered = sorted(((len(v), k) for k, v in matches.items() if v), reverse=True)
    detected = ordered[0][1] if ordered else "UNKNOWN"
    # A resume's education section or an employment offer's generic title is
    # not sufficient to override an explicit document heading.
    heading = '\n'.join([line.strip() for line in text.splitlines() if line.strip()][:3])
    strong = {k for k, pattern in PATTERNS.items() if re.search(r'(?im)^\s*(?:SPECIMEN\s+)?(?:'+pattern+r')\s*(?:$|[-:])',heading)}
    if len(strong)==1:
        detected=next(iter(strong))
    return detected, [str(x)[:100] for x in matches.get(detected, [])[:20]]


def page_classifications(pages, selected):
    return [{'page':p.number,'detectedType':classify(p.text,selected)[0],
             'evidence':classify(p.text,selected)[1], 'confidence':None,
             'reviewRequired':True} for p in pages]


def group_type(kind):
    if kind in ("ielts", "pte", "toefl", "duolingo"):
        return "english"
    return kind


def date_value(value):
    from datetime import datetime

    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        try:
            return date.fromisoformat(value).isoformat()
        except ValueError:
            return None
    for fmt in ("%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(value, fmt).date().isoformat()
        except ValueError:
            pass
    # Ambiguous numeric day/month is deliberately left unresolved.
    return None


def mrz_check(value):
    alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    return str(
        sum(
            (0 if ch == "<" else alphabet.index(ch)) * (7, 3, 1)[i % 3]
            for i, ch in enumerate(value)
        )
        % 10
    )


def structured(pages, selected, extra_tables=None):
    raw = "\n".join("\n".join(line.text for line in p.lines) if p.quality.get("readingOrder") == "coordinate-section-bands" else p.text for p in pages)
    # Only an explicit printed number-format declaration changes locale. Never
    # infer it from nationality, currency or student preferences.
    numeric_locale = 'decimal-comma' if re.search(r'(?im)^\s*number\s+format\s*:\s*decimal\s+comma\s+and\s+dot\s+grouping\s*$', raw) else None
    kind, evidence = classify(raw, selected)
    page_types = page_classifications(pages,selected)
    groups = {group_type(p['detectedType']) for p in page_types if p['detectedType']!='UNKNOWN'}
    mixed = len(pages)>1 and len(groups)>1
    if mixed:
        kind,evidence='UNKNOWN',['MIXED_DOCUMENT_BUNDLE; split and review each document separately']
    group = group_type(kind)
    fields = []
    findings = []
    tables = list(extra_tables or [])

    def finding(
        rule, key, message, source=None, severity="REVIEW_REQUIRED", expected=None
    ):
        findings.append(
            Finding(
                ruleId=rule,
                field=key,
                message=message,
                source=source,
                severity=severity,
                expected=expected,
            )
        )

    def add(key, value, source=None, origin="extracted"):
        normalized = (
            unicodedata.normalize("NFKC", value).strip() if value is not None else None
        )
        dtype = "text"
        if key in ('institution','university') and normalized:
            # Do not split an already spaced issuer's ordinary branded token
            # (e.g. McMaster). Only a token with multiple fused word boundaries
            # is a spacing candidate; original evidence still requires review.
            boundary=r'(?<=[a-z])(?=[A-Z][a-z])'
            spaced=re.sub(r'\S+',lambda m: re.sub(boundary,' ',m[0]) if len(re.findall(boundary,m[0]))>=2 else m[0],normalized)
            if spaced != normalized:
                normalized=spaced
                finding('text.issuer-spacing',key,'Camel-case issuer spacing normalized; compare original printed evidence before confirmation.',source)
        if key in NUMERIC:
            dtype = "decimal"
            parsed = decimal_value(normalized, numeric_locale)
            if parsed is not None:
                normalized = str(parsed)
            elif value is not None:
                finding(
                    "numeric.parse", key, "Number format requires confirmation.", source
                )
        if key in DATE_KEYS and value:
            dtype = "date"
            normalized = date_value(value)
            if normalized is None:
                finding(
                    "date.parse",
                    key,
                    "Date is ambiguous or unsupported; confirm the original value.",
                    source,
                )
        if key == "accountNumber" and value:
            digits = re.sub(r"\D", "", value)
            normalized = "****" + digits[-4:]
            value = normalized
            if source:
                source = source.model_copy(
                    update={
                        "text": re.sub(
                            re.escape(source.text),
                            "Account number: " + normalized,
                            source.text,
                        )
                    }
                )
        fields.append(
            ExtractedField(
                key=key,
                label=re.sub(r"([A-Z])", r" \1", key).capitalize(),
                original=value,
                normalized=normalized,
                dataType=dtype,
                source=source,
                origin=origin,
            )
        )

    if mixed:
        finding('document.mixed-bundle',None,'Different document categories were detected across logical pages. Upload separate documents; no combined identity or academic fields were inferred.')
    employment_sentence = {}
    if group == 'employment':
        # Only this explicit paragraph grammar; no employer/title/date inference.
        paragraph = re.compile(r"(?:this is to certify that\s+)?(?P<fullName>[^|:;]{2,100}?)\s+(?:was|is)\s+employed\s+(?:with|by)\s+(?P<organization>[^|:;]{2,120}?)\s+as\s+(?P<jobTitle>[^|:;]{2,100}?)\s+from\s+(?P<startDate>\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})\s+to\s+(?P<endDate>\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})(?:[.;]|$)", re.I)
        for page in pages:
            for line in page.lines:
                match = paragraph.fullmatch(line.text.strip())
                if match:
                    employment_sentence = {key:(value.strip(),line) for key,value in match.groupdict().items()}
                    break
            if employment_sentence:break
    from .field_association import field_lines
    associated_pages = [(page, list(field_lines(page, LABELS))) for page in pages]
    for key in GROUPS.get(group, []):
        candidates = []
        label = LABELS[key].replace(r'\s+', r'\s*')
        pattern = re.compile(r"^\s*(?:" + label + r")\s*[:：]\s*(.+?)\s*$", re.I)
        for page, associated in associated_pages:
            for index, line in enumerate(associated):
                match = pattern.match(line.text)
                if match:
                    candidates.append((match.group(1), line))
                elif re.fullmatch(r"\s*(?:" + label + r")\s*[:：]?\s*", line.text, re.I):
                    # Only an adjacent value on the same page is eligible. Never consume
                    # another label/table row or cross a page boundary as a value.
                    if index + 1 >= len(associated):
                        continue
                    following = associated[index + 1]
                    value = following.text.strip()
                    if not value or len(value) > 250 or re.search(r"[:：|\t]", value):
                        continue
                    if any(re.fullmatch(r"\s*(?:" + label + r")\s*[:：]?\s*", value, re.I) for label in LABELS.values()):
                        continue
                    if line.bbox and following.bbox:
                        left = min(point[0] for point in line.bbox)
                        next_left = min(point[0] for point in following.bbox)
                        width = max(point[0] for point in line.bbox) - left
                        if abs(left - next_left) > max(30, width * 0.5):
                            continue
                    candidates.append((value, following))
        if not candidates and key in employment_sentence:
            candidates.append(employment_sentence[key])
        if candidates:
            value, source = candidates[0]
            add(key, value, source)
            if len({v.casefold().strip() for v, _ in candidates}) > 1:
                finding(
                    "field.conflict",
                    key,
                    "Multiple printed values were found; review the sources.",
                    source,
                )
        else:
            add(key, None, origin="missing")
    # Real supported table rows require explicit column separators/header context. Unrecognized layouts remain raw text.
    for page in pages:
        if page.method == 'docx-text' and any(t.get('method') == 'docx-table' for t in tables):
            # Word's logical text already contains its native table cells. Do
            # not interpret that same serialization as a second printed table.
            # Keep distinct identical native tables (different XML paths).
            continue
        header = None
        header_source = None
        rows = []
        for line in page.lines:
            explicit='|' in line.text or '\t' in line.text
            cells=[c.strip() for c in re.split(r"\s*\|\s*|\t| {3,}",line.text)]
            if not explicit:cells=[c for c in cells if c]
            if len(cells)>3 and not cells[0] and not cells[-1]:cells=cells[1:-1]
            cell_evidence={}
            if header is not None and header_source is not None:
                from .table_geometry import align_row, append_continuation
                # Complete explicit rows already encode their column order.
                # Proportional-font character positions differ with text width;
                # do not remap valid native delimiters through header anchors.
                aligned=align_row(header_source,line,len(header)) if len(cells)!=len(header) else None
                if aligned:
                    cells,cell_evidence=aligned
                    if append_continuation(rows,cells,cell_evidence,line):continue
            lowered = [c.casefold() for c in cells]
            if len(cells) == 1 and re.fullmatch(r'subject(?: name)?\s+(?:maximum(?: marks)?|max)\s+(?:obtained(?: marks)?|marks obtained)', line.text.strip(), re.I):
                cells = ['Subject','Maximum','Obtained']
                lowered = [cell.lower() for cell in cells]
            elif len(cells) == 1 and header and [value.lower() for value in header] == ['subject','maximum','obtained']:
                row_match = re.fullmatch(r'(.+?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)',line.text.strip())
                if row_match:
                    cells = list(row_match.groups())
                    lowered = [cell.lower() for cell in cells]
            if sum(bool(c) for c in cells) >= 2 and not any(':' in cell or '：' in cell for cell in cells) and not any(decimal_value(cell, numeric_locale) is not None for cell in cells) and any(
                x in " ".join(lowered)
                for x in [
                    "subject",
                    "debit",
                    "credit",
                    "transaction",
                    "maximum",
                    "obtained",
                    "description", "amount", "currency", "quantity", "price", "credits", "grade", "item", "balance",
                ]
            ):
                if header and rows:
                    tables.append(
                        {
                            "page": page.number,
                            "headers": header,
                            "rows": rows,
                            "method": page.method,
                            "reviewRequired": True,
                        }
                    )
                header = cells
                header_source = line
                rows = []
            elif header and len(cells) == len(header) and sum(bool(c) for c in cells)>=2:
                rows.append(
                    {
                        "cells": cells,
                        "source": line.model_dump(),
                        "spatialCellSources": cell_evidence,
                        "reviewRequired": True,
                    }
                )
                if len(rows) >= 500:
                    break
        if header and rows:
            tables.append(
                {
                    "page": page.number,
                    "headers": header,
                    "rows": rows,
                    "method": page.method,
                    "reviewRequired": True,
                }
            )
    selected_group = next(
        (
            g
            for tokens, g in [
                (["passport"], "passport"),
                (["marksheet", "transcript", "degree"], "academic"),
                (["ielts", "pte", "toefl", "duolingo"], "english"),
                (["resume", "cv"], "resume"),
                (["bank_statement"], "financial"),
                (["offer", "admission"], "university"),
            ]
            if any(t in selected.lower() for t in tokens)
        ),
        None,
    )
    if selected_group and group not in (selected_group, "UNKNOWN"):
        finding(
            "classification.disagreement",
            None,
            "Detected content differs from the selected category; confirm the document type.",
        )
    for table in tables:
        headers = [str(h).strip().lower() for h in table["headers"]]
        seen_rows = set()
        max_index = next(
            (i for i, h in enumerate(headers) if "maximum" in h or h == "max"), None
        )
        obtained_index = next(
            (i for i, h in enumerate(headers) if "obtained" in h), None
        )
        for row in table["rows"]:
            cells = row["cells"]
            signature = tuple(cells)
            if signature in seen_rows:
                finding(
                    "table.duplicate-row",
                    None,
                    "Repeated table row requires review; it was not automatically summed.",
                )
            seen_rows.add(signature)
            if (
                max_index is not None
                and obtained_index is not None
                and max(max_index, obtained_index) < len(cells)
            ):
                maximum_cell = decimal_value(cells[max_index])
                obtained_cell = decimal_value(cells[obtained_index])
                if (
                    maximum_cell is not None
                    and obtained_cell is not None
                    and not 0 <= obtained_cell <= maximum_cell
                ):
                    finding(
                        "table.marks-range",
                        None,
                        "Subject obtained marks exceed the printed maximum.",
                        severity="ERROR",
                    )
    values = {f.key: f.normalized for f in fields}
    total, maximum, printed = (
        decimal_value(values.get(k))
        for k in ("obtainedMarks", "maximumMarks", "percentage")
    )
    if total is not None and maximum is not None:
        if maximum <= 0 or total < 0 or total > maximum:
            finding(
                "marks.range",
                "obtainedMarks",
                "Obtained marks must lie between zero and the stated maximum.",
                severity="ERROR",
            )
        else:
            percentage = (total * 100 / maximum).quantize(
                Decimal(".01"), rounding=ROUND_HALF_UP
            )
            add("calculatedPercentage", str(percentage), origin="calculated")
            if printed is not None and abs(percentage - printed) > Decimal(".01"):
                finding(
                    "marks.percentage",
                    "percentage",
                    "Printed percentage differs from calculated percentage.",
                    severity="ERROR",
                    expected=str(percentage),
                )
    if group == 'academic':
        scale = decimal_value(values.get('gradingScale'))
        for key in ('cgpa','sgpa'):
            number = decimal_value(values.get(key))
            if number is not None and (number < 0 or scale is not None and (scale <= 0 or number > scale)):
                finding('academic.printed-scale',key,'Printed grade is outside the explicitly stated scale; no grade conversion was applied.',severity='ERROR')
        backlogs = decimal_value(values.get('backlogs'))
        if backlogs is not None and (backlogs < 0 or backlogs != backlogs.to_integral_value()):
            finding('academic.backlog-count','backlogs','An explicitly printed backlog count must be a nonnegative whole number; no missing count was inferred.',severity='ERROR')
    if group == "financial":
        numbers = [
            decimal_value(values.get(k))
            for k in ("openingBalance", "totalCredits", "totalDebits", "closingBalance")
        ]
        if (
            all(n is not None for n in numbers)
            and numbers[0] + numbers[1] - numbers[2] != numbers[3]
        ):
            finding(
                "financial.balance",
                "closingBalance",
                "Opening balance plus credits minus debits differs from closing balance.",
                severity="ERROR",
            )
    if kind == "ielts":
        for key in ("overall", "listening", "reading", "writing", "speaking"):
            n = decimal_value(values.get(key))
            if n is not None and not (
                0 <= n <= 9 and n * 2 == (n * 2).to_integral_value()
            ):
                finding(
                    "ielts.printed-range",
                    key,
                    "Printed IELTS band is outside 0-9 half-band increments.",
                    severity="ERROR",
                )
    for first, last in [
        ("issueDate", "expiryDate"),
        ("startDate", "endDate"),
        ("statementStart", "statementEnd"),
    ]:
        a, b = values.get(first), values.get(last)
        if a and b and a > b:
            finding(
                "date.order", last, "End date precedes start date.", severity="ERROR"
            )
    if group == "passport":
        from .mrz import additional_mrz

        extra_fields, extra_findings = additional_mrz(raw)
        fields.extend(extra_fields)
        findings.extend(extra_findings)
        lines = [re.sub(r"\s", "", s) for s in raw.splitlines()]
        for i, l1 in enumerate(lines[:-1]):
            l2 = lines[i + 1]
            if (
                len(l1) == 44
                and l1.startswith("P<")
                and len(l2) == 44
                and re.fullmatch("[A-Z0-9<]+", l2)
            ):
                source = Source(text=l1 + "\n" + l2, method="mrz-td3")
                add("mrz", l1 + "\n" + l2, source)
                add("mrzDocumentNumber", l2[:9].rstrip("<"), source)
                add("mrzBirthYYMMDD", l2[13:19], source)
                add("mrzExpiryYYMMDD", l2[21:27], source)
                add("mrzNationality", l2[10:13], source)
                parts = l1[5:].split("<<", 1)
                add("mrzSurname", parts[0].replace("<", " ").strip(), source)
                if len(parts) > 1:
                    add("mrzGivenNames", parts[1].replace("<", " ").strip(), source)
                for visible, mrz_digits in [
                    ("dateOfBirth", l2[13:19]),
                    ("expiryDate", l2[21:27]),
                ]:
                    if (
                        values.get(visible)
                        and values[visible].replace("-", "")[2:] != mrz_digits
                    ):
                        finding(
                            "mrz.visible-date",
                            visible,
                            "Printed visible date differs from the MRZ date digits.",
                            source,
                        )

                for label, text, digit in [
                    ("document", l2[:9], l2[9]),
                    ("birth", l2[13:19], l2[19]),
                    ("expiry", l2[21:27], l2[27]),
                    ("composite", l2[:10] + l2[13:20] + l2[21:43], l2[43]),
                ]:
                    finding(
                        "mrz." + label,
                        "mrz",
                        "TD3 "
                        + label
                        + " checksum "
                        + (
                            "matches."
                            if mrz_check(text) == digit
                            else "does not match."
                        ),
                        source,
                        "INFO" if mrz_check(text) == digit else "ERROR",
                    )
                finding(
                    "mrz.century",
                    "mrz",
                    "MRZ two-digit years require century confirmation; no date was silently inferred.",
                    source,
                )
                if values.get("passportNumber") and values["passportNumber"].replace(
                    " ", ""
                ) != l2[:9].replace("<", ""):
                    finding(
                        "mrz.visible-number",
                        "passportNumber",
                        "Visible number differs from MRZ number.",
                        source,
                    )
                break
    for f in fields:
        if f.origin == "missing":
            finding(
                "field.missing",
                f.key,
                "Field was not located; leave unavailable or enter a supported correction.",
            )
        elif f.source and f.source.confidence is not None and f.source.confidence < 0.7:
            finding(
                "ocr.low-confidence",
                f.key,
                "Low recognition confidence; review the source.",
                f.source,
            )
    # Section text preserves multiple records without inventing employer/date relationships.
    if group == "resume":
        from .resume import HEADINGS, logical_lines
        summary_lines = []
        in_summary = False
        summary_input = []
        for page in pages:
            if page.quality.get('readingOrder') == 'coordinate-section-bands':
                summary_input.extend(logical_lines([page]))
            else:
                # Raw paragraph text may exceed the bounded evidence snippet.
                summary_input.extend((text.strip(),Source(text=text[:2000],page=page.number,method=page.method)) for text in page.text.splitlines())
        for text, source in summary_input:
            heading = HEADINGS.get(text.lower().strip(': '))
            if heading:
                if in_summary:
                    break
                in_summary = heading == 'summary'
            elif in_summary and text:
                summary_lines.append((text, source))
        if summary_lines:
            summary = '\n'.join(text for text, _ in summary_lines)
            fields = [field for field in fields if field.key != 'summary']
            add('summary', summary[:2000], Source(text=summary[:2000], page=summary_lines[0][1].page if len({source.page for _,source in summary_lines}) == 1 else None, method='section-text'))
            if len(summary) > 2000:
                finding('resume.summary-limit', 'summary', 'Summary exceeds the structured field limit; full printed text remains in the original pages and requires review.')
        header = [line for page in pages[:1] for line in page.lines if line.text.strip()][:4]
        # An unlabelled header is a candidate, not an assertion of identity.
        if len(header) >= 2 and re.search(r'(?i)\b(?:developer|engineer|designer|analyst|manager|student|consultant)\b', header[1].text):
            name = header[0].text.strip()
            if re.fullmatch(r"[^\W\d_]+(?:[ .'-]+[^\W\d_]+){1,4}", name, re.UNICODE) and not re.search(r'(?i)resume|curriculum|specimen|engineer|developer', name):
                current = next((f for f in fields if f.key == 'fullName'), None)
                if current is not None and current.original is None:
                    fields.remove(current)
                    add('fullName', name, header[0])
                    finding('resume.header-candidate', 'fullName', 'Unlabelled name candidate from resume header; confirm against the original.', header[0])
                add('designation', header[1].text.split('|')[0].strip()[:500], header[1])
        for key, pattern in [('email', r'[A-Za-z0-9.!#$%&\x27*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
                             ('phone', r'(?<!\d)(?:\+\d{1,3}[ -]?)?\d{10}(?!\d)')]:
            current = next((f for f in fields if f.key == key), None)
            if current is not None and current.original is None:
                candidates = [(match[0], line) for line in header for match in re.finditer(pattern, line.text)]
                if len({value for value, _ in candidates}) == 1:
                    fields.remove(current)
                    add(key, candidates[0][0], candidates[0][1])
        for index, line in enumerate(header[1:], 1):
            # Printed city/region pair before a contact separator; no geocoding or country inference.
            # The second line usually starts with a job title, so there the pair must follow a separator.
            pair = r"([^\W\d_][\w .'-]{1,60},\s*[^\W\d_][\w .'-]{1,60})(?=\s*\||\s*$)"
            match = re.search(r"\|\s*" + pair, line.text) if index == 1 else re.match(r"^\s*" + pair, line.text)
            location = next((f for f in fields if f.key == 'location'), None)
            if match and ('|' in line.text or re.search(r'(?i)\b(?:location|address)\b',line.text)) and location is not None and location.original is None:
                fields.remove(location)
                add('location', match[1].strip(), line)
                break
        for heading in [
            "Education",
            "Experience",
            "Employment",
            "Skills",
            "Projects",
            "Certifications",
            "Languages",
        ]:
            match = re.search(
                r"(?im)^"
                + heading
                + r"\s*:?\s*\n([\s\S]*?)(?=\n[A-Z][A-Za-z ]{2,25}:?\s*\n|\Z)",
                raw,
            )
            if match:
                add(
                    heading.lower() + "Text",
                    match.group(1).strip(),
                    Source(text=match.group(0)[:2000], method="section-text"),
                )
    # Validation is evaluated against the final candidate set, after header recovery.
    present = {f.key for f in fields if f.normalized is not None and str(f.normalized).strip()}
    findings = [f for f in findings if not (f.ruleId == 'field.missing' and f.field in present)]
    return kind, evidence, fields, tables[:100], findings[:1000]
