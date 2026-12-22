"""Selective private local second opinion. Candidate agreement never approves data."""
import json
from urllib.parse import urlparse
from .contracts import Result

CRITICAL = {"fullName", "passportNumber", "dateOfBirth", "obtainedMarks", "maximumMarks", "cgpa", "closingBalance", "overall", "tuitionFee"}


def reasons(result):
    output = []
    if result["detectedType"] == "UNKNOWN":
        output.append("unknown_document_type")
    if any(f["key"] in CRITICAL and f["normalized"] is None for f in result["fields"]):
        output.append("missing_critical_fields")
    if any(f["ruleId"] in ("field.conflict", "numeric.parse", "date.parse") or f["severity"] == "ERROR" for f in result["findings"]):
        output.append("validation_or_conflict")
    if any(p["quality"].get("status") == "LIMITED" for p in result["pages"]):
        output.append("limited_page_quality")
    return output


def candidate_provenance(item, result):
    if item.get('source'):
        return {'kind':'DIRECT','source':item['source'],'complete':True}
    if item.get('origin')=='calculated' and item['key']=='calculatedPercentage':
        inputs=[f for f in result['fields'] if f['key'] in ('obtainedMarks','maximumMarks')]
        return {'kind':'DERIVED','formula':'obtainedMarks / maximumMarks * 100',
                'inputs':[{'field':f['key'],'value':f['normalized'],'source':f.get('source')} for f in inputs],
                'complete':len(inputs)==2 and all(f.get('source') and f.get('normalized') is not None for f in inputs)}
    return {'kind':'MISSING' if item.get('normalized') is None else 'UNBOUND','complete':False}


def compare(primary, secondary):
    """Never overwrite the primary or shift table cells based on positional guesses."""
    fields = []
    secondary_fields = {f["key"]: f for f in secondary["fields"]}
    for field in primary["fields"]:
        other = secondary_fields.get(field["key"])
        if field['key'].startswith('genericField'):
            matches = [item for item in secondary['fields'] if item['key'].startswith('genericField') and item['label'].casefold() == field['label'].casefold()]
            own = [item for item in primary['fields'] if item['key'].startswith('genericField') and item['label'].casefold() == field['label'].casefold()]
            other = matches[0] if len(matches) == len(own) == 1 else None
        if not other or other["normalized"] is None:
            continue
        outcome = "AGREEMENT" if field["normalized"] == other["normalized"] else "CONFLICT" if field["normalized"] is not None else "ALTERNATIVE_ONLY"
        fields.append({"field": field["key"], "outcome": outcome,
                       "candidates": [{"engine": name, "original": item["original"], "normalized": item["normalized"], "source": item["source"], "origin":item.get("origin","extracted"), "provenance":candidate_provenance(item,candidate_result), "reviewRequired": True,
                                       "validationFindings": [finding for finding in candidate_result['findings'] if finding.get('field') == field['key']]}
                                      for name, item, candidate_result in (("primary", field, primary), ("secondary-local", other, secondary))]})
    tables = [];rejected_tables=[]
    for index, table in enumerate(secondary["tables"][:50]):
        if any(item.get('tableType')=='academic-subjects' for item in primary['tables']) and table.get('tableType')!='academic-subjects':
            rejected_tables.append({'secondaryIndex':index,'reason':'NO_SUPPORTED_SUBJECT_ALIGNMENT','candidate':table})
            continue
        matched = next((t for t in primary["tables"] if t.get("page") == table.get("page") and t.get("headers") == table.get("headers")), None)
        same = matched is not None and [r.get("cells") for r in matched.get("rows", [])] == [r.get("cells") for r in table.get("rows", [])]
        tables.append({"secondaryIndex": index, "outcome": "AGREEMENT" if same else "REVIEW_REQUIRED", "candidate": table})
    return {"status": "COMPARED", "fields": fields, "tables": tables, 'rejectedTableCandidates':rejected_tables,
            'unboundGenericCandidates':[field for field in secondary['fields'] if field['key'].startswith('genericField')][:40],
            'secondaryDurationMs':secondary.get('durationMs'), 'secondaryStageTimings':secondary.get('timings',{}),
            'secondaryPageTimings':[page.get('quality',{}).get('timings') for page in secondary['pages']],
            "secondaryEngines": secondary["engines"], "secondaryFindings": secondary['findings'], "secondaryType": secondary["detectedType"],
            "classificationConflict": primary["detectedType"] != secondary["detectedType"],
            "reviewRequired": True}


def selective(data, selected, result, settings, *, transport=None):
    why = reasons(result)
    bilingual_academic = result['detectedType']=='academic' and 'CENTRAL BOARD OF SECONDARY EDUCATION' in result['rawText'].upper() and 'MARKS STATEMENT' in result['rawText'].upper()
    hindi = selected.endswith('_hindi') or sum('\u0900' <= char <= '\u097f' for char in result['rawText']) >= 3 or bilingual_academic
    if hindi:
        why.append('devanagari_or_explicit_hindi')
    if bilingual_academic:
        why.append('bilingual_academic_header_review')
    if not settings.OCR_SECONDARY_ENABLED or settings.OCR_DEFAULT_ENGINE != "rapidocr":
        return result
    decision = {"status": "NOT_NEEDED", "reasons": why, "fields": [], "tables": []}
    result["multiEngine"] = decision
    if not why:
        return result
    if result['pages'] and all(page['method'] in ('pdf-text','docx-text') for page in result['pages']):
        decision['status'] = 'DIRECT_TEXT_REVIEW_REQUIRED'
        return result
    if len(data) > 5242880 or len(result["pages"]) > 3 or data.startswith(b"PK"):
        decision["status"] = "LIMIT_REVIEW_REQUIRED"
        return result
    url = settings.OCR_SECONDARY_HINDI_URL if hindi else settings.OCR_SECONDARY_URL
    endpoint = urlparse(url)
    if endpoint.scheme != "http" or endpoint.hostname not in ("127.0.0.1", "localhost") or endpoint.username or endpoint.password or endpoint.path not in ("", "/") or endpoint.query or endpoint.fragment:
        raise ValueError("Secondary service must use configured private loopback origin")
    import httpx
    try:
        from .regions import secondary_input
        request_data, scope = secondary_input(data, result, hindi)
        with httpx.Client(transport=transport, timeout=45, follow_redirects=False, trust_env=False) as client:
            with client.stream("POST", url.rstrip("/") + "/api/v1/documents/analyze",
                               headers={"X-Service-Key": settings.OCR_SERVICE_KEY},
                               files={"file": ("document", request_data, "application/octet-stream")}, data={"selected_type": selected}) as response:
                if response.status_code != 200:
                    raise ValueError("Secondary unavailable")
                size, secondary = 0, None
                for line in response.iter_lines():
                    size += len(line)
                    if size > 2600000:
                        raise ValueError("Secondary response limit")
                    event = json.loads(line)
                    if event.get("event") == "result":
                        secondary = Result.model_validate(event["result"]).model_dump()
                    elif event.get("event") == "error":
                        raise ValueError("Secondary processing failure")
                if secondary is None:
                    raise ValueError("Secondary incomplete")
        existing = {field['key'] for field in result['fields']}
        for field in secondary['fields']:
            if field['key'].startswith('genericField'):
                continue  # Generated positions are not cross-engine semantic identities.
            if field['key'] not in existing and len(result['fields']) < 160:
                result['fields'].append({**field,'original':None,'normalized':None,'source':None,'origin':'missing','reviewRequired':True})
        result["multiEngine"] = {**compare(result, secondary), "reasons": why, 'scope':scope}
        if len(json.dumps(result, ensure_ascii=False)) > 2200000:
            result["multiEngine"] = {"status": "EVIDENCE_SIZE_LIMIT_REVIEW_REQUIRED", "reasons": why, "fields": [], "tables": []}
    except Exception:
        decision["status"] = "UNAVAILABLE_REVIEW_REQUIRED"
    return result
