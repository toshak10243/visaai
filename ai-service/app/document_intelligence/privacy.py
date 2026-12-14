"""Minimize supported financial identifiers throughout result strings, not original files."""

import re


def mask_identifiers(text):
    labels = r"(?:account\s*(?:number|no\.?|#)|a/?c\s*(?:no\.?|number)|iban|aadhaar(?:\s*(?:number|no\.?))?|pan(?:\s*(?:number|no\.?))?)"

    def replace(match):
        value = re.sub(r"[^A-Za-z0-9]", "", match[2])
        return match[1] + ("****" + value[-4:] if len(value) > 4 else value)

    return re.sub(
        r"(?im)(" + labels + r"\s*[:：]\s*)([A-Z0-9][A-Z0-9 -]{4,40})(?=\s*$)",
        replace,
        text,
    )


def redact_tree(value):
    if isinstance(value, str):
        return mask_identifiers(value)
    if isinstance(value, list):
        return [redact_tree(v) for v in value]
    if isinstance(value, dict):
        return {k: redact_tree(v) for k, v in value.items()}
    return value
