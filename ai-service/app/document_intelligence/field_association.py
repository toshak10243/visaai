"""Evidence-preserving field views, never rewrites original OCR pages."""
import re


def field_lines(page, labels):
    heading = re.compile(r'^\s*(?:'+ '|'.join(labels.values()).replace(r'\s+',r'\s*') +r')\s*[:：]', re.I)
    for line in page.lines:
        fragments=line.fragments
        if len(fragments)>1 and sum(bool(heading.match(f.text)) for f in fragments)>=2:
            for fragment in fragments:
                # Real token geometry and printed text, no fictitious char box.
                yield line.model_copy(update=dict(text=fragment.text,bbox=fragment.bbox,confidence=fragment.confidence,fragments=[],span=None,method=fragment.method+'-field-fragment'))
        else:
            yield line
