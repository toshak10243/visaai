"""Bounded PDF text geometry. Raw page text remains unchanged as provenance."""
import re
from .contracts import Source

HEADINGS = re.compile(r'(?i)^(summary|professional summary|profile|education|academic qualifications|academic background|experience|employment|work experience|professional experience|skills|technical skills|technologies used|technologies|projects|certifications|awards|achievements|languages)\s*:?$')


def reading_order(lines, width):
    def top(line):
        return min(p[1] for p in line.bbox) if line.bbox else 0
    def left(line):
        return min(p[0] for p in line.bbox) if line.bbox else 0
    physical = sorted(lines, key=lambda x: (round(top(x) / 3), left(x)))
    bands, band = [], []
    for line in physical:
        if HEADINGS.fullmatch(line.text.strip()) and left(line) < width * .22:
            if band:
                bands.append(band)
            band = [line]
        else:
            band.append(line)
    if band:
        bands.append(band)
    output = []
    for band in bands:
        heading = band[:1] if HEADINGS.fullmatch(band[0].text.strip()) else []
        body = band[len(heading):]
        # Split only narrow, disjoint columns with repeated left alignments.
        clusters = []
        for line in sorted(body, key=left):
            if not clusters or left(line) - left(clusters[-1][0]) > width * .08:
                clusters.append([])
            clusters[-1].append(line)
        independent = len(clusters) >= 2 and all(len(c) >= 2 for c in clusters) and all(
            max(max(p[0] for p in x.bbox) for x in a) + 8 < min(left(x) for x in b)
            for a, b in zip(clusters, clusters[1:]))
        output.extend(heading)
        output.extend([line for column in clusters for line in sorted(column,key=top)] if independent else body)
    return output


def text_sources(textpage, raw_text, number, width, height):
    import pypdfium2.raw as raw
    if textpage.count_chars() > 50000:
        raise ValueError('PDF coordinate character limit')
    groups, chars = [], []
    for index in range(textpage.count_chars()):
        value = raw.FPDFText_GetUnicode(textpage.raw,index)
        char = chr(value) if 0 < value <= 0x10ffff and not 0xd800 <= value <= 0xdfff else ''
        if char in ('\r','\n'):
            if chars:
                groups.append(chars)
                chars = []
        elif char:
            chars.append((char,textpage.get_charbox(index)))
    if chars:
        groups.append(chars)
    sources, offset = [], 0
    for group in groups:
        text = ''.join(c for c,_ in group).strip()
        boxes = [b for c,b in group if c.strip() and b[2] > b[0] and b[3] > b[1]]
        if not text or not boxes:
            continue
        # Each original PDF stream line keeps its exact text and evidence.
        start = raw_text.find(text,offset)
        span = (start,start+len(text)) if start >= 0 else None
        if span:
            offset = span[1]
        l,b,r,t = min(x[0] for x in boxes),min(x[1] for x in boxes),max(x[2] for x in boxes),max(x[3] for x in boxes)
        sources.append(Source(page=number,text=text[:2000],span=span,
            bbox=[[l,height-t],[r,height-t],[r,height-b],[l,height-b]],method='pdf-text'))
    return reading_order(sources,width)
