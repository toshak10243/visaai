"""ICAO TD1/TD2 check-digit consistency only; no issuing-authority verification."""

import re
from .parsers import mrz_check
from .contracts import ExtractedField, Finding, Source


def additional_mrz(raw):
    lines = [re.sub(r"\s", "", x) for x in raw.splitlines()]
    for i, first in enumerate(lines):
        form = None
        checks = []
        number = birth = expiry = nationality = names = None
        if (
            len(first) == 30
            and first[:1] in "IAC"
            and i + 2 < len(lines)
            and len(lines[i + 1]) == len(lines[i + 2]) == 30
        ):
            second, third = lines[i + 1 : i + 3]
            if not all(re.fullmatch("[A-Z0-9<]+", x) for x in [first, second, third]):
                continue
            form = "TD1"
            number = first[5:14]
            birth = second[:6]
            expiry = second[8:14]
            nationality = second[15:18]
            names = third
            checks = [
                ("document", number, first[14]),
                ("birth", birth, second[6]),
                ("expiry", expiry, second[14]),
                (
                    "composite",
                    first[5:30] + second[:7] + second[8:15] + second[18:29],
                    second[29],
                ),
            ]
            source_text = "\n".join([first, second, third])
        elif (
            len(first) == 36
            and first[:1] in "IACV"
            and i + 1 < len(lines)
            and len(lines[i + 1]) == 36
        ):
            second = lines[i + 1]
            if not all(re.fullmatch("[A-Z0-9<]+", x) for x in [first, second]):
                continue
            form = "TD2"
            number = second[:9]
            birth = second[13:19]
            expiry = second[21:27]
            nationality = second[10:13]
            names = first[5:]
            checks = [
                ("document", number, second[9]),
                ("birth", birth, second[19]),
                ("expiry", expiry, second[27]),
                ("composite", second[:10] + second[13:20] + second[21:35], second[35]),
            ]
            source_text = first + "\n" + second
        if form:
            source = Source(text=source_text, method="mrz-" + form.lower())
            values = {
                "mrzFormat": form,
                "mrzDocumentNumber": number.rstrip("<"),
                "mrzBirthYYMMDD": birth,
                "mrzExpiryYYMMDD": expiry,
                "mrzNationality": nationality,
                "mrzSurname": names.split("<<")[0].replace("<", " ").strip(),
            }
            fields = [
                ExtractedField(key=k, label=k, original=v, normalized=v, source=source)
                for k, v in values.items()
            ]
            findings = [
                Finding(
                    ruleId="mrz." + name,
                    field="mrz",
                    severity="INFO"
                    if digit.isdigit() and mrz_check(text) == digit
                    else "ERROR",
                    message=form
                    + " "
                    + name
                    + " checksum "
                    + (
                        "matches."
                        if digit.isdigit() and mrz_check(text) == digit
                        else "does not match or extended format requires review."
                    ),
                    source=source,
                )
                for name, text, digit in checks
            ]
            findings.append(
                Finding(
                    ruleId="mrz.century",
                    field="mrz",
                    severity="REVIEW_REQUIRED",
                    message="Two-digit years and extended document-number formats require confirmation; dates were not inferred.",
                    source=source,
                )
            )
            return fields, findings
    return [], []
