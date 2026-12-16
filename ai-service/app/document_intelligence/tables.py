"""Explicit table context. Never carry a numeric column across incompatible headers."""

import re
from .parsers import decimal_value


def header_key(headers):
    aliases = {
        "max marks": "maximum",
        "maximum marks": "maximum",
        "max": "maximum",
        "marks obtained": "obtained",
        "obtained marks": "obtained",
        "subject name": "subject",
        "course title": "subject",
        "withdrawal": "debit",
        "withdrawals": "debit",
        "deposit": "credit",
        "deposits": "credit",
    }
    return tuple(
        aliases.get(
            re.sub(r"\s+", " ", str(h).lower().strip()),
            re.sub(r"\s+", " ", str(h).lower().strip()),
        )
        for h in headers
    )


def enrich_tables(tables, pages):
    previous = None
    for index, table in enumerate(tables):
        table["tableId"] = f"table-{index + 1}"
        signature = header_key(table["headers"])
        table["normalizedHeaders"] = list(signature)
        page = table.get("page")
        actual_page = next((p for p in pages if p.number == page), None)
        numeric_locale = 'decimal-comma' if actual_page and re.search(r'(?im)^\s*number\s+format\s*:\s*decimal\s+comma\s+and\s+dot\s+grouping\s*$',actual_page.text) else None
        context = None
        if page:
            actual = next((p for p in pages if p.number == page), None)
            if actual:
                contexts = re.findall(
                    r"(?im)^\s*(?:semester|term)\s*[: -]?\s*([IVXivx\d]+)\s*$",
                    actual.text,
                )
                context = contexts[0].upper() if len(set(contexts)) == 1 else None
        table["semester"] = context
        if (
            previous
            and signature == header_key(previous["headers"])
            and page
            and previous.get("page")
            and page == previous["page"] + 1
            and context == previous.get("semester")
        ):
            # Preserve tables separately. Link only compatible consecutive pages, without summing.
            table["continuationOf"] = previous["tableId"]
            table["continuationRequiresReview"] = True
        for row in table["rows"]:
            cells = row["cells"]
            row["sourcePage"] = page
            source = row.get("source") or {}
            row_text = source.get("text", "")
            # A row box is not a cell box. Preserve exact supported character
            # spans, and explicitly avoid claiming pixel precision we do not have.
            row["cellEvidence"] = []
            cursor = 0
            for column, value in enumerate(cells):
                position = row_text.find(value, cursor) if value and row_text else -1
                span = [position, position + len(value)] if position >= 0 else None
                if span:
                    cursor = span[1]
                row["cellEvidence"].append({"column": column, "text": value,
                    "page": page, "spanInSourceRow": span, "sourceReference": "parent-row.source" if source else None,
                    "coordinatePrecision": "ROW_ONLY" if source.get("bbox") else "UNAVAILABLE",
                    "reviewRequired": True})
                fragments=row.get('academicCellSources',{}).get(column) or row.get('academicCellSources',{}).get(str(column)) or row.get('spatialCellSources',{}).get(str(column))
                if fragments:
                    row['cellEvidence'][-1].update({'fragments':fragments,'coordinatePrecision':'OCR_FRAGMENT','reviewRequired':True})
            row["semester"] = context
            row["uncertainColumns"] = []
            if len(cells) != len(signature):
                row["uncertainColumns"] = list(range(len(cells)))
            numeric = []
            for col, (head, value) in enumerate(zip(signature, cells)):
                if any(
                    token in head
                    for token in (
                        "maximum",
                        "obtained",
                        "debit",
                        "credit",
                        "balance",
                        "grade point",
                        "credits",
                    )
                ):
                    parsed = decimal_value(value, numeric_locale)
                    numeric.append(
                        {
                            "column": col,
                            "original": value,
                            "normalized": str(parsed) if parsed is not None else None,
                        }
                    )
                    if parsed is None:
                        row["uncertainColumns"].append(col)
            row["numericCells"] = numeric
            if table.get("mergedCells"):
                row["uncertainColumns"] = list(range(len(cells)))
            row["reviewRequired"] = True
        previous = table
    return tables
