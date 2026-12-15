"""Evidence-bound resume records. Explicit layouts only; no guessed company/date joins."""

import re
from datetime import date
from .contracts import ResumeRecord, Resume


def pdf_link_candidates(pdf):
    """Read bounded URI annotations as untrusted text; never follow a link."""
    import ctypes
    from urllib.parse import urlsplit
    import pypdfium2.raw as raw

    links = []
    for number in range(min(len(pdf), 50)):
        page = pdf[number]
        try:
            position = ctypes.c_int(0)
            link = raw.FPDF_LINK()
            for _ in range(100):
                if not raw.FPDFLink_Enumerate(page.raw, ctypes.byref(position), ctypes.byref(link)):
                    break
                action = raw.FPDFLink_GetAction(link)
                size = raw.FPDFAction_GetURIPath(pdf.raw, action, None, 0) if action else 0
                if not 1 < size <= 2049:
                    continue
                buffer = ctypes.create_string_buffer(size)
                raw.FPDFAction_GetURIPath(pdf.raw, action, buffer, size)
                value = buffer.value.decode('utf-8', errors='replace')
                try:
                    url = urlsplit(value)
                    valid = url.scheme in ('https', 'http') and bool(url.hostname) and not url.username and not url.password
                except ValueError:
                    valid = False
                if valid and not any(ord(c) < 32 for c in value) and value not in links:
                    links.append(value)
                    if len(links) == 20:
                        return links
        finally:
            page.close()
    return links


MONTHS = {
    name.lower(): i
    for i, name in enumerate(
        [
            "January",
            "February",
            "March",
            "April",
            "May",
            "June",
            "July",
            "August",
            "September",
            "October",
            "November",
            "December",
        ],
        1,
    )
}
MONTHS.update({k[:3]: v for k, v in list(MONTHS.items())})
DATE = r"(?:(?:0[1-9]|1[0-2])\s+\d{4}|\d{4}-(?:0[1-9]|1[0-2])|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})"
PERIOD = re.compile(
    rf"(?i)({DATE})\s*(?:to|[-–—])\s*({DATE}|present|current|ongoing)\b"
)
YEAR_PERIOD = re.compile(r'\b((?:19|20)\d{2})\s*(?:to|[-\u2013\u2014])\s*((?:19|20)\d{2}|present|current|ongoing)\b',re.I)
HEADINGS = {
    "education": "education",
    "academic qualifications": "education",
    "academic background": "education",
    "experience": "employment",
    "employment": "employment",
    "work experience": "employment",
    "professional experience": "employment",
    "skills": "skills",
    "technical skills": "skills",
    "technologies": "skills",
    "projects": "projects",
    "certifications": "certifications",
    "awards": "awards",
    "achievements": "awards",
    "languages": "languages",
    "summary": "summary",
    "profile": "summary",
}


def month(value):
    if re.fullmatch(r"\d{4}-\d{2}", value):
        return value
    if re.fullmatch(r"(?:0[1-9]|1[0-2])\s+\d{4}", value):
        m, y = value.split()
        return f"{y}-{m}"
    parts = value.lower().split()
    return f"{int(parts[1]):04d}-{MONTHS[parts[0]]:02d}"


def union_months(records, as_of):
    intervals = []
    for r in records:
        if not r.startMonth or (not r.endMonth and not r.current):
            continue
        a = int(r.startMonth[:4]) * 12 + int(r.startMonth[5:]) - 1
        end = as_of[:7] if r.current else r.endMonth
        b = int(end[:4]) * 12 + int(end[5:]) - 1 + (0 if r.current else 1)
        if b < a:
            continue
        intervals.append((a, b))
    merged = []
    for a, b in sorted(intervals):
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return sum(b - a for a, b in merged) if intervals else None


def logical_lines(pages):
    """Keep independent detected columns together, with evidence on the original page."""
    for page in pages:
        lines = list(page.lines)
        boxed = [x for x in lines if x.bbox]
        columns = [lines]
        if len(boxed) >= 8 and page.width:
            middle = page.width * 0.5
            left = [
                x
                for x in boxed
                if max(p[0] for p in x.bbox) < middle - page.width * 0.025
            ]
            right = [
                x
                for x in boxed
                if min(p[0] for p in x.bbox) > middle + page.width * 0.025
            ]
            if (
                len(left) >= 3
                and len(right) >= 3
                and len(left) + len(right) >= len(lines) * 0.8
            ):
                used = {id(x) for x in left + right}
                columns = [[x for x in lines if id(x) not in used], left, right]
        for column in columns:
            for source in column:
                for text in source.text.splitlines():
                    yield text.strip(), source


def parse_resume(pages, as_of=None):
    as_of = as_of or date.today().isoformat()
    result = Resume(experienceAsOf=as_of)
    section = None
    record = None
    texts = []
    record_source = None
    record_pages = set()

    def flush():
        nonlocal record, texts, record_source, record_pages
        if record and section in ("education", "employment"):
            record["source"] = record_source.model_copy(
                update={
                    "text": "\n".join(texts)[:2000],
                    "span": None,
                    "bbox": None,
                    "page": record_source.page if len(record_pages) == 1 else None,
                }
            )
            if len(getattr(result, section)) < 30:
                getattr(result, section).append(ResumeRecord(**record))
            else:
                result.limitations.append(
                    "Record limit reached; remaining text requires manual review."
                )
        record, texts, record_source = None, [], None
        record_pages = set()

    for text, source in logical_lines(pages):
        if not text:
            continue
        heading = HEADINGS.get(text.lower().strip(": "))
        if heading:
            flush()
            section = heading
            continue
        if section in ("education", "employment"):
            keyvalue = re.match(
                r"(?i)^(company|employer|organization|institution|university|school|college|role|job title|position|designation|qualification|degree|specialization|major)\s*:\s*(.+)$",
                text,
            )
            month_period = PERIOD.search(text)
            period = month_period or YEAR_PERIOD.search(text)
            firstkey = keyvalue and keyvalue[1].lower() in (
                "company",
                "employer",
                "organization",
                "institution",
                "university",
                "school",
                "college",
            )
            if (
                not period
                and not keyvalue
                and " | " in text
                and record
                and record.get("organization")
            ):
                flush()
            if firstkey and record and record.get("organization"):
                flush()
            if period and record and record.get("dateText"):
                flush()
            if record is None:
                record = {}
                record_source = source
            texts.append(text)
            record_pages.add(source.page)
            if keyvalue:
                key = keyvalue[1].lower()
                target = (
                    "organization"
                    if firstkey
                    else "qualification"
                    if key in ("qualification", "degree")
                    else "specialization"
                    if key in ("specialization", "major")
                    else "title"
                )
                record[target] = keyvalue[2][:500]
            elif period:
                prefix = text[:period.start()].strip(" ,|\u2013\u2014-")
                if prefix and not record.get("organization"):
                    record["organization"] = prefix[:500]
                record["dateText"] = period[0]
                record['datePrecision'] = 'month' if month_period else 'year'
                record['startYear'] = int(month(period[1])[:4]) if month_period else int(period[1])
                record["startMonth"] = month(period[1]) if month_period else None
                record["current"] = period[2].lower() in (
                    "present",
                    "current",
                    "ongoing",
                )
                record['endYear'] = None if record['current'] else int(month(period[2])[:4]) if month_period else int(period[2])
                record["endMonth"] = None if record["current"] or not month_period else month(period[2])
                if record["endYear"] and record["endYear"] < record["startYear"] or record["endMonth"] and record["endMonth"] < record["startMonth"]:
                    result.limitations.append(
                        "A record has reversed dates; excluded from experience total."
                    )
            elif not record.get("organization") and " | " in text:
                a, b = text.split(" | ", 1)
                record["title" if section == "employment" else "qualification"] = a[
                    :500
                ]
                record["organization"] = b[:500]
            elif section == "education" and re.match(r"(?i)^(?:[BM](?:CA|BA|Sc|Tech)|Bachelor|Master|Diploma|PhD)\b", text):
                record["qualification"] = re.split(r"\s*[-\u2013\u2014]\s*", text, maxsplit=1)[0][:500]
                grade = re.search(r"(?i)\b(?:CGPA|GPA|percentage)\s*[:\-\u2013\u2014]?\s*\d+(?:\.\d+)?\s*%?", text)
                if grade:
                    record["gradeText"] = grade[0][:100]
                record.setdefault("responsibilities", []).append(text[:1000])
            elif not record.get(
                "title" if section == "employment" else "qualification"
            ):
                record["title" if section == "employment" else "qualification"] = text[
                    :500
                ]
            else:
                if len(record.setdefault("responsibilities", [])) < 40:
                    record["responsibilities"].append(text.lstrip("•- ")[:1000])
                else:
                    result.limitations.append(
                        "Responsibility limit reached; remaining text requires manual review."
                    )
        elif section in ("skills", "projects", "certifications", "awards", "languages"):
            values = (
                re.split(r"[,;|•]", text)
                if section in ("skills", "languages")
                else [text]
            )
            for v in values:
                value = v.strip(" -•")[:1000]
                limit = 100 if section == "skills" else 40
                if (
                    value
                    and value not in getattr(result, section)
                    and len(getattr(result, section)) < limit
                ):
                    getattr(result, section).append(value)
    flush()
    for page in pages:
        for match in re.finditer(r"https?://[^\s<>\"']{1,400}", page.text):
            link = match.group(0).rstrip('.,);]')
            if link not in result.professionalLinks and len(result.professionalLinks) < 20:
                result.professionalLinks.append(link)
    result.experienceMonths = union_months(result.employment, as_of)
    if any(
        not r.organization or not r.startMonth
        for r in result.education + result.employment
    ):
        result.limitations.append(
            "Incomplete/unlabelled records require review; no missing company or date was inferred."
        )
    if any(
        not r.startMonth or (not r.endMonth and not r.current)
        for r in result.employment
    ):
        result.limitations.append(
            "Experience total excludes records without an explicit month-level interval."
        )
    if len(result.education) + len(result.employment) == 0:
        result.limitations.append(
            "No supported resume record structure found; original section text remains available."
        )
    return result.model_dump()
