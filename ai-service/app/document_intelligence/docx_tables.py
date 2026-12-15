"""Bounded native Word tables, preserving explicit merge/parent relationships."""
from docx.oxml.ns import qn


def table_tree(table,path,depth=0):
    if depth>3 or len(table.rows)>500 or len(table.columns)>50:
        raise ValueError('DOCX table structure limit')
    rows=[];merges=[];children=[];seen=set()
    for ri,row in enumerate(table.rows):
        values=[]
        for ci,cell in enumerate(row.cells):
            values.append(cell.text)
            tc=cell._tc
            properties=tc.tcPr
            span=properties.find(qn('w:gridSpan')) if properties is not None else None
            vertical=properties.find(qn('w:vMerge')) if properties is not None else None
            if tc in seen or span is not None or vertical is not None:
                merges.append({'row':ri,'column':ci,'columnSpan':int(span.get(qn('w:val'))) if span is not None else None,'verticalMerge':vertical is not None})
            if tc not in seen:
                for ni,nested in enumerate(cell.tables):children.extend(table_tree(nested,f'{path}.r{ri}.c{ci}.t{ni}',depth+1))
            seen.add(tc)
        rows.append(values)
    output=[]
    if rows:
        output.append({'page':None,'headers':rows[0],'rows':[{'cells':r,'source':{'page':None,'text':' | '.join(r)[:2000],'method':'docx-table','span':None,'bbox':None,'confidence':None},'reviewRequired':True} for r in rows[1:]],'method':'docx-table','mergedCells':merges,'docxPath':path,'reviewRequired':True})
    output.extend(children)
    if len(output)>100:raise ValueError('DOCX nested table limit')
    return output
