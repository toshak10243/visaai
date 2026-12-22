"""Evidence-preserving field views, never rewrites original OCR pages."""
import re


def field_lines(page, labels):
    heading = re.compile(r'^\s*(?:'+ '|'.join(labels.values()).replace(r'\s+',r'\s*') +r')\s*[:：]', re.I)
    label_only = re.compile(r'^\s*(?:'+ '|'.join(labels.values()).replace(r'\s+',r'\s*') +r')\s*[:：]\s*$', re.I)
    for line in page.lines:
        fragments=line.fragments
        if len(fragments)>1 and sum(bool(heading.match(f.text)) for f in fragments)>=2:
            for fragment in fragments:
                # Real token geometry and printed text, no fictitious char box.
                yield line.model_copy(update=dict(text=fragment.text,bbox=fragment.bbox,confidence=fragment.confidence,fragments=[],span=None,method=fragment.method+'-field-fragment'))
        elif len(fragments)>1 and label_only.fullmatch(fragments[0].text) and not any(heading.match(f.text) for f in fragments[1:]):
            # Row grouping inserts pipes between OCR fragments. They were never
            # printed value characters. Associate the actual label/value tokens,
            # preserving original fragments/row box and leaving page text intact.
            # Do not strip arbitrary punctuation, signs or identifier characters.
            yield line.model_copy(update=dict(text=fragments[0].text+' '+' '.join(f.text for f in fragments[1:]),span=None,method=line.method+'-field-associated'))
        else:
            yield line
