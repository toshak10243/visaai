"""Bounded, evidence-first understanding for unfamiliar layouts.

This is a deterministic candidate index, not an unrestricted semantic model.
Printed labels stay labels; no inferred person/organization relationships.
"""
import re
import unicodedata
from .contracts import ExtractedField
from .parsers import PATTERNS, date_value
from .privacy import mask_identifiers, redact_tree


def understand(pages):
    candidates, sections, pairs, entities, limitations = [], [], [], [], []
    scripts = {"Latin": 0, "Devanagari": 0, "Other": 0}
    seen = set()
    total_lines = sum(len(page.lines) for page in pages)
    remaining = 600
    for page in pages:
        matches = []
        for category, pattern in PATTERNS.items():
            evidence = list(re.finditer(pattern, page.text, re.I))[:8]
            if evidence:
                matches.append({"category": category, "page": page.number,
                    "evidence": [{"text": match[0], "span": [match.start(), match.end()]} for match in evidence],
                    "confidence": None, "reviewRequired": True})
        candidates.extend(matches)
        for char in page.text:
            if char.isalpha():
                name = unicodedata.name(char, '')
                scripts['Devanagari' if 'DEVANAGARI' in name else 'Latin' if 'LATIN' in name else 'Other'] += 1
        for index, source in enumerate(page.lines):
            if remaining <= 0:
                break
            remaining -= 1
            text = source.text.strip()
            if not text:
                continue
            # Avoid paragraph colons/URLs becoming uncontrolled arbitrary fields.
            match = re.fullmatch(r'([^:：|\n]{2,64})\s*[:：]\s*([^\n]{1,2000})', text)
            if match and not re.search(r'https?\s*$', match[1], re.I):
                label, value = match[1].strip(), match[2].strip()
                signature = (page.number, label.casefold(), value)
                if signature not in seen and len(pairs) < 80:
                    seen.add(signature)
                    masked = mask_identifiers(label + ': ' + value)
                    value = masked.split(': ', 1)[1]
                    pairs.append({"label": label, "value": value, "source": redact_tree(source.model_dump()),
                        "relationship": "PRINTED_LABEL_VALUE", "reviewRequired": True})
            # A standalone colon label can associate only the immediate next
            # same-page line, with aligned boxes when geometry exists.
            elif re.fullmatch(r'[^:：|\n]{2,64}[:：]', text) and index + 1 < len(page.lines):
                following = page.lines[index + 1]
                value = following.text.strip()
                aligned = True
                if source.bbox and following.bbox:
                    left = min(p[0] for p in source.bbox)
                    right = max(p[0] for p in source.bbox)
                    top = max(p[1] for p in source.bbox)
                    height = max(1, top - min(p[1] for p in source.bbox))
                    aligned = (min(p[0] for p in following.bbox) <= right and
                        max(p[0] for p in following.bbox) >= left and
                        0 <= min(p[1] for p in following.bbox) - top <= height * 2)
                if aligned and value and len(value) <= 2000 and not re.search(r'[:：|]', value) and len(pairs) < 80:
                    label = text[:-1].strip()
                    masked = mask_identifiers(label + ': ' + value).split(': ', 1)[1]
                    value_source = following.model_dump()
                    if masked != value:
                        value_source.update(text=masked, span=None, fragments=[])
                    pairs.append({"label": label, "value": masked,
                        "source": value_source, "labelSource": redact_tree(source.model_dump()),
                        "relationship": "ADJACENT_LABEL_CANDIDATE", "reviewRequired": True})
            if len(sections) < 120 and len(text) <= 120 and (text.isupper() or text.endswith(':')):
                sections.append({"title": text, "source": source.model_dump(), "reviewRequired": True})
            patterns = {"email": r'\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b',
                "date": r'\b(?:\d{4}-\d{2}-\d{2}|\d{1,2} [A-Za-z]{3,9} \d{4})\b',
                "currencyAmount": r'(?:INR|USD|CAD|AUD|GBP|EUR|AED)\s+\d[\d.,]*(?:\s|$)'}
            for entity_type, pattern in patterns.items():
                for entity in re.finditer(pattern, text):
                    if len(entities) >= 160:
                        break
                    value = entity[0].strip()
                    entities.append({"type": entity_type, "original": value,
                        "normalized": date_value(value) if entity_type == 'date' else None,
                        "source": source.model_dump(), "spanInSource": [entity.start(), entity.end()],
                        "reviewRequired": True})
    if total_lines > 600:
        limitations.append('Candidate index limited to the first 600 source lines; complete bounded page text remains available.')
    if len(pairs) == 80 or len(entities) == 160 or len(sections) == 120:
        limitations.append('Candidate index reached a bound; review complete source text for additional content.')
    if len(pairs) > 40:
        limitations.append('Editable generic fields limited to the first 40 pairs; remaining evidence is retained in the candidate index.')
    languages = ['hi' for _ in [0] if scripts['Devanagari'] >= 3] + ['en-candidate' for _ in [0] if scripts['Latin'] >= 3]
    if scripts['Other']:
        limitations.append('Additional scripts detected; local model support and recognition require review.')
    if scripts['Latin']:
        limitations.append('Latin script alone does not establish English language or correct bilingual recognition.')
    return redact_tree({"schemaVersion": "document-understanding-v1", "classificationCandidates": candidates,
        "languageCandidates": languages, "scriptCounts": scripts, "sections": sections,
        "keyValues": pairs, "entities": entities, "limitations": limitations,
        "confidenceCalibration": "NOT_CALIBRATED", "reviewRequired": True})


def generic_fields(understanding, fields):
    """Use existing correction/review lifecycle without changing specialized keys."""
    output = list(fields)
    for index, pair in enumerate(understanding['keyValues'][:40]):
        if len(output) >= 160:
            break
        key = 'genericField' + str(index + 1)
        if any(field.key == key for field in output):
            continue
        output.append(ExtractedField(key=key, label=pair['label'], original=pair['value'],
            normalized=pair['value'], source=pair['source'], reviewRequired=True))
    return output
