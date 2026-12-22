"""Bounded evidence-backed table row views. No rasterization or inferred values."""
import re


def align_row(header_source, line, columns):
    headers=header_source.fragments
    fragments=line.fragments or ([line] if line.bbox and not re.search(r'[|\t]',line.text) else [])
    if len(headers)!=columns or not fragments or not all(f.bbox for f in headers):
        return None
    lefts=[min(p[0] for p in f.bbox) for f in headers]
    if any(b<=a for a,b in zip(lefts,lefts[1:])):return None
    boundaries=[(a+b)/2 for a,b in zip(lefts,lefts[1:])]
    values=['']*columns; evidence={}
    for f in fragments:
        if not f.bbox:return None
        left=min(p[0] for p in f.bbox); right=max(p[0] for p in f.bbox)
        col=sum(left>b for b in boundaries)
        if col+1<columns and right>lefts[col+1]:return None
        values[col]=(values[col]+' '+f.text).strip()
        evidence.setdefault(str(col),[]).append(f.model_dump())
    return values,evidence


def append_continuation(rows, cells, evidence, line):
    if not rows or not line.bbox or re.search(r'\d',line.text):return False
    if re.match(r'\s*(?:note|result|signature|semester|total|page|prepared|authorized)\b',line.text,re.I):return False
    occupied=[i for i,v in enumerate(cells) if v]
    if len(occupied)!=1:return False
    row=rows[-1]; source=row.get('source') or {}; box=source.get('bbox')
    if not box:return False
    height=max(p[1] for p in box)-min(p[1] for p in box)
    gap=min(p[1] for p in line.bbox)-max(p[1] for p in box)
    col=occupied[0]
    if gap>max(5,height*.8) or gap < -height or not row['cells'][col] or re.search(r'\d',row['cells'][col]):return False
    row['cells'][col]+=' '+cells[col]
    row.setdefault('continuationSources',[]).append(line.model_dump())
    for key,fragments in evidence.items():row.setdefault('spatialCellSources',{}).setdefault(key,[]).extend(fragments)
    row['continuationRequiresReview']=True
    return True
