"""Conservative spatial table candidates independent of a document template.

Requires printed header fragments and at least two aligned data rows. Missing
cells stay empty. Ambiguous/merged fragments are retained as alternatives,
never copied into more than one cell or silently split.
"""
import re


def center(fragment):
    return sum(point[0] for point in fragment.bbox) / len(fragment.bbox)


def reconstruct(pages, existing):
    output = list(existing)
    for page in pages:
        if any(table.get('page') == page.number for table in existing):
            continue  # Do not replace category-specific or native Word tables.
        header = None
        rows = []
        uncertain = []

        def flush():
            nonlocal header, rows, uncertain
            if header and len(rows) >= 2 and len(output) < 100:
                output.append({'page': page.number, 'headers': [f.text for f in header],
                    'headerSources': [f.model_dump() for f in header], 'rows': rows,
                    'ambiguousFragments': uncertain, 'tableType': 'spatial-candidate',
                    'rowLimitReached': len(rows) >= 100, 'sourceLineLimitReached': len(page.lines) > 1500,
                    'method': 'printed-header-column-alignment', 'reviewRequired': True,
                    'limitations': ['Inferred columns require review; merged cells and semantic roles are not assumed.'] +
                        (['Row limit reached; compare remaining complete page text.'] if len(rows) >= 100 else []) +
                        (['Source-line limit reached; compare remaining complete page text.'] if len(page.lines) > 1500 else [])})
            header, rows, uncertain = None, [], []

        previous_bottom = None
        for line in page.lines[:1500]:
            fragments = sorted([f for f in line.fragments if f.bbox and f.text.strip()], key=center)
            if header and line.bbox and previous_bottom is not None:
                height = max(point[1] for point in line.bbox) - min(point[1] for point in line.bbox)
                if min(point[1] for point in line.bbox) - previous_bottom > max(20, height * 3):
                    flush()
            if re.match(r'\s*(?:note|abbreviations?|signature|result|page\s+\d|prepared by|authorized by)\b', line.text, re.I):
                flush()
                continue
            # Header must have short non-numeric printed fragments and an
            # independently meaningful repeated-record heading, not prose.
            likely_header = (2 <= len(fragments) <= 12 and
                all(len(f.text) <= 50 and not re.search(r'\d', f.text) for f in fragments) and
                re.search(r'\b(?:date|description|item|quantity|amount|subject|credit|debit|balance|code|grade|employee|component|price)\b', line.text, re.I))
            if likely_header:
                if header and [f.text.casefold() for f in fragments] == [f.text.casefold() for f in header]:
                    continue
                flush()
                if all(max(p[0] for p in a.bbox) < min(p[0] for p in b.bbox) for a,b in zip(fragments,fragments[1:])):
                    header = fragments
            elif header and fragments:
                centers = [center(f) for f in header]
                boundaries = [(a+b)/2 for a,b in zip(centers, centers[1:])]
                cells = [''] * len(header)
                evidence = {}
                for fragment in fragments:
                    x = center(fragment)
                    column = sum(x > boundary for boundary in boundaries)
                    crosses = any(min(p[0] for p in fragment.bbox) < boundary < max(p[0] for p in fragment.bbox) for boundary in boundaries)
                    if crosses:
                        if len(uncertain) < 100:
                            uncertain.append({'source':fragment.model_dump(),'reason':'CROSSES_INFERRED_COLUMN_BOUNDARY'})
                        continue
                    cells[column] = (cells[column] + ' ' + fragment.text).strip()
                    evidence.setdefault(str(column), []).append(fragment.model_dump())
                if sum(bool(cell) for cell in cells) >= 2 and any(re.search(r'\d', cell) for cell in cells):
                    rows.append({'cells':cells,'source':line.model_dump(),'spatialCellSources':evidence,'reviewRequired':True})
                else:
                    flush()
                if len(rows) >= 100:
                    flush()
            if line.bbox:
                previous_bottom = max(point[1] for point in line.bbox)
        flush()
    return output
