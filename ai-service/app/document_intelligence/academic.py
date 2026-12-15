"""Evidence-bound academic headers and subject tables, not issuer verification."""
import re
from decimal import Decimal, ROUND_HALF_UP
from .contracts import ExtractedField, Finding, Source

HEADERS = ['Subject code','Subject name','Theory','Internal / practical','Total','Marks in words','Positional grade','Maximum marks']
NUMBER = {'ZERO':0,'ONE':1,'TWO':2,'THREE':3,'FOUR':4,'FIVE':5,'SIX':6,'SEVEN':7,'EIGHT':8,'NINE':9,'TEN':10,'ELEVEN':11,'TWELVE':12,'THIRTEEN':13,'FOURTEEN':14,'FIFTEEN':15,'SIXTEEN':16,'SEVENTEEN':17,'EIGHTEEN':18,'NINETEEN':19,'TWENTY':20,'THIRTY':30,'FORTY':40,'FIFTY':50,'SIXTY':60,'SEVENTY':70,'EIGHTY':80,'NINETY':90}


def words_number(value):
    tokens=re.findall(r'[A-Z]+',value.upper())
    if not tokens or any(token not in NUMBER and token not in ('AND','HUNDRED','THOUSAND') for token in tokens):
        return None
    total,current=0,0
    for token in tokens:
        if token=='AND': continue
        if token=='HUNDRED': current=max(1,current)*100
        elif token=='THOUSAND': total+=max(1,current)*1000;current=0
        else: current+=NUMBER[token]
    return total+current


def integer(value):
    return int(value) if re.fullmatch(r'\d{1,4}',str(value).strip()) else None


def bounds(source):
    return [min(p[0] for p in source.bbox),min(p[1] for p in source.bbox),max(p[0] for p in source.bbox),max(p[1] for p in source.bbox)] if source.bbox else None


def role(text):
    text=re.sub(r'\s+',' ',text.upper()).strip()
    if re.search(r'IN WORDS|शब्दों',text): return 5
    if re.search(r'MAXIMUM|MAX\.? MARKS|पूर्णांक',text): return 7
    if re.search(r'POSITIONAL|GRADE|ग्रेड',text): return 6
    if re.search(r'THEORY|सैद्धान्तिक',text): return 2
    if re.search(r'INTERNAL|ASSESSMENT|PRACTICAL|\bIA\b|I\.A\.|\bPR\.',text): return 3
    if re.fullmatch(r'TOTAL|कुल',text): return 4
    if re.search(r'SUBJECT CODE|\bCODE\b|^SUB\.?$',text): return 0
    if re.fullmatch(r'SUBJECT(?: NAME)?|विषय',text): return 1
    return None


def academic_table(page):
    text=page.text
    if not (re.search(r'(?i)\bsubject\b|विषय',text) and re.search(r'(?i)theory|internal|assessment|practical',text) and re.search(r'(?i)\btotal\b',text) and re.search(r'(?i)\bgrade\b|ग्रेड',text)):
        return None
    centers={};column_boxes={};header_sources=[];rows=[];started=False;rejected=0
    maximum=re.search(r'(?i)(?:maximum|max\.?)\s+marks\s+per\s+subject\s*[:=]\s*(\d{1,3})\b',text)
    per_subject_max=integer(maximum[1]) if maximum else None
    for source in page.lines:
        line=source.text.strip()
        parts=[part.strip() for part in line.split('|')]
        fragments=list(source.fragments)
        units=fragments or [source]
        # A header band may occupy several OCR rows; keep each column's own box.
        if not started and not re.match(r'^\d{3}(?:\s|\|)',line):
            found=False
            for unit in units:
                column=role(unit.text)
                if column is not None and unit.bbox:
                    box=bounds(unit);centers[column]=(box[0]+box[2])/2;column_boxes[column]=box;found=True
            if found or re.search(r'(?i)\bcode\b|theory|in words|positional',line):
                header_sources.append(source.model_dump())
        if started and re.search(r'(?i)abbreviations|result|controller|signature|co-scholastic',line): break
        cells=['']*8;cell_sources={}
        code=next((unit for unit in units if re.fullmatch(r'\d{3}',unit.text.strip())),None)
        if fragments and code and all(column in centers for column in range(7)):
            # Assign to printed header column centers, never shift a missing cell.
            for unit in units:
                box=bounds(unit)
                if not box: continue
                x=(box[0]+box[2])/2
                ordered=sorted(column_boxes,key=lambda key:column_boxes[key][0])
                boundaries=[(column_boxes[a][2]+column_boxes[b][0])/2 if column_boxes[a][2]<=column_boxes[b][0] else (centers[a]+centers[b])/2 for a,b in zip(ordered,ordered[1:])]
                column=next((ordered[index] for index,boundary in enumerate(boundaries) if x<=boundary),ordered[-1])
                # Subject headings are often centered over a very wide column;
                # a short left-aligned name must not fall into the code column.
                numeric_left=min(column_boxes[key][0] for key in (2,3,4))
                if centers[0]<centers[1] and column_boxes[0][2]<x<numeric_left and re.search(r'[A-Za-z\u0900-\u097f]{2}',unit.text):
                    column=1
                cells[column]=(cells[column]+' '+unit.text.strip()).strip()
                cell_sources.setdefault(column,[]).append(unit.model_dump())
        elif len(parts) in (7,8) and re.fullmatch(r'\d{3}',parts[0]):
            cells=parts+([''] if len(parts)==7 else [])
        else:
            match=re.fullmatch(r'(\d{3})\s+([A-Za-z][A-Za-z .()/-]{1,90}?)\s+(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s+([A-Za-z -]+?)\s+([A-E][12]?|AB)\s*',line,re.I)
            if match: cells=list(match.groups())+['']
        if not re.fullmatch(r'\d{3}',cells[0]) or not re.search(r'[A-Za-z\u0900-\u097f]{2}',cells[1]):
            if len(parts)>=2 and re.fullmatch(r'\d{3}',parts[0]) and re.search(r'[A-Za-z\u0900-\u097f]{2}',parts[1]):rejected+=1
            continue
        if re.fullmatch(r'(?i)subject(?: name)?|code|total|result|signature|abbreviations?',cells[1]): continue
        if not any(integer(cells[index]) is not None for index in (2,3,4)): continue
        if per_subject_max and not cells[7]: cells[7]=str(per_subject_max)
        rows.append({'cells':cells,'source':source.model_dump(),'academicCellSources':cell_sources,'reviewRequired':True})
        started=True
        if len(rows)>=100: break
    if not rows: return None
    return {'page':page.number,'headers':HEADERS,'rows':rows,'method':'academic-header-spatial-v1','tableType':'academic-subjects','reviewRequired':True,'headerEvidence':header_sources[:20],'columnCenters':centers,'alignmentRejected':rejected,'maximumBasis':{'kind':'PRINTED_PER_SUBJECT_MAXIMUM','text':maximum[0]} if maximum else {'kind':'PRINTED_ROW_MAXIMUM'} if 7 in centers else None}


def validate_table(table):
    findings=[];totals=[];maximums=[];codes=set();all_rows=not table.get('alignmentRejected')
    if not all_rows: findings.append(Finding(ruleId='academic.row-alignment',severity='REVIEW_REQUIRED',message='Some subject-row candidates could not be aligned. Aggregate withheld; compare the original.'))
    for index,row in enumerate(table['rows']):
        cells=row['cells'];theory,internal,total,maximum=(integer(cells[i]) for i in (2,3,4,7))
        checks=[]
        def check(rule,valid,message):
            checks.append({'rule':rule,'outcome':'PASS' if valid else 'REVIEW_REQUIRED'})
            if not valid: findings.append(Finding(ruleId='academic.'+rule,field=None,severity='REVIEW_REQUIRED',message=f'Row {index+1}: '+message,source=Source(**row['source'])))
        check('components',theory is not None and internal is not None and total is not None and theory+internal==total,'Theory plus internal/practical does not establish the printed total; check missing values/alignment.')
        written=words_number(cells[5])
        check('words',written is not None and total is not None and written==total,'Marks in words do not corroborate the numerical total.')
        check('unique-code',cells[0] not in codes,'Repeated subject code; aggregate withheld.')
        codes.add(cells[0])
        row['academicChecks']=checks
        if total is not None: totals.append(total)
        if maximum is not None and maximum>0 and total is not None and total<=maximum: maximums.append(maximum)
        all_rows=all_rows and all(item['outcome']=='PASS' for item in checks)
    obtained=sum(totals) if all_rows and len(totals)==len(table['rows']) else None
    maximum=sum(maximums) if obtained is not None and len(maximums)==len(table['rows']) and table.get('maximumBasis') else None
    percentage=str((Decimal(obtained)*100/Decimal(maximum)).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)) if maximum else None
    table['calculation']={'obtained':obtained,'maximum':maximum,'percentage':percentage,'origin':'calculated','rowCount':len(table['rows']),'scope':'All detected subject rows; not an official admission/best-subject percentage. Verify completeness and applicable rules.','maximumBasis':table.get('maximumBasis'),'requiresReview':True}
    if maximum is None: findings.append(Finding(ruleId='academic.maximum-basis',severity='REVIEW_REQUIRED',message='No complete supported maximum-mark basis: percentage is withheld. Do not assume 100 marks per subject.'))
    return findings


def extract_academic(pages,fields,tables,findings):
    def add(key,value,source,origin='extracted',dtype='text',printed=None):
        existing=next((field for field in fields if field.key==key),None)
        if existing and existing.normalized:
            if existing.normalized!=value: findings.append(Finding(ruleId='academic.field-candidate',field=key,severity='REVIEW_REQUIRED',message='An additional academic candidate requires comparison with the printed value.',source=source))
            return
        fields[:]=[field for field in fields if field.key!=key]
        fields.append(ExtractedField(key=key,label=re.sub(r'([A-Z])',r' \1',key).capitalize(),original=(printed if printed is not None else value) if origin=='extracted' else None,normalized=value,source=source,origin=origin,dataType=dtype))
    for page in pages:
        for i,source in enumerate(page.lines):
            line=source.text.strip()
            if re.search(r'(?i)CENTRAL BOARD OF SECONDARY EDUCATION',line): add('board','CENTRAL BOARD OF SECONDARY EDUCATION',source)
            patterns={
                'fullName':r'(?i)name\s*(?:(?:is|of)\s+|[:|]\s*)?(.+)$',
                'rollNumber':r'(?i)roll\s*(?:no\.?|number)\s*[:|]?\s*([A-Za-z0-9/-]{3,30})',
                'motherName':r'(?i)mother[\x27\u2019]?s?\s*(?:name\s*)?[:|]?\s*(.+)$',
                'fatherName':r'(?i)(?:father[\x27\u2019]?s?\s*(?:/\s*guardian[\x27\u2019]?s?)?|guardian[\x27\u2019]?s?)\s*(?:name\s*)?[:|]?\s*(.+)$',
                'passingYear':r'(?i)(?:secondary school examination|examination year)\s*[,=:]?\s*((?:19|20)\d{2})\b',
                'result':r'(?i)\bresult\b\s*[:|]?\s*(PASS|FAIL|COMPARTMENT|ESSENTIAL REPEAT)\b',
            }
            for key,pattern in patterns.items():
                if key=='fullName' and re.search(r'(?i)mother|father|guardian|school',line): continue
                match=re.search(pattern,line)
                if match:
                    value=match[1].strip(' :|')
                    if value and len(value)<=250: add(key,value,source)
            # Some bilingual OCR prefixes touch the English Name label.
            if re.search(r'(?i)name\s+is\s+',line) and not re.search(r'(?i)mother|father|guardian',line):
                add('fullName',re.split(r'(?i)name\s+is\s+',line,maxsplit=1)[1].strip(),source)
            dob=re.search(r'(?i)date of birth\s*[:|]?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{4})',line)
            if dob:
                from .parsers import date_value
                value=date_value(dob[1])
                written=re.search(r'(?i)\b(\d{1,2})(?:ST|ND|RD|TH)\s+([A-Z]+)\s+([A-Z -]+)$',line)
                if written:
                    from datetime import date
                    from .resume import MONTHS
                    year=words_number(written[3]);month=MONTHS.get(written[2].lower())
                    day=int(written[1]);numeric=[int(x) for x in re.split(r'[/-]',dob[1])]
                    if month and year and numeric==[day,month,year]:
                        try: value=date(year,month,day).isoformat()
                        except ValueError: value=None
                    else: value=None
                if value: add('dateOfBirth',value,source,dtype='date',printed=dob[1])
                else: findings.append(Finding(ruleId='academic.date-ambiguous',field='dateOfBirth',severity='REVIEW_REQUIRED',message='Printed numeric birth date is ambiguous; confirm against the original.',source=source))
            school=re.search(r'(?i)\bschool\s*[:|]?\s*(\d{3,8})\s*[-:]\s*(.+)$',line)
            if school:
                add('schoolCode',school[1],source)
                value=school[2].strip();school_source=source
                if i+1<len(page.lines) and source.bbox:
                    following=page.lines[i+1];a=bounds(source);b=bounds(following)
                    if b and 0<=b[1]-a[3]<=max(10,(a[3]-a[1])*.8) and abs(b[0]-a[0])<max(10,(page.width or 1000)*.03) and not re.search(r'(?i)name|roll|birth|marks|subject|code|grade|result|board|school|theory|internal',following.text):
                        value+='\n'+following.text.strip()
                        left,top,right,bottom=min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])
                        school_source=source.model_copy(update={'text':(source.text+'\n'+following.text)[:2000],'span':None,'bbox':[[left,top],[right,top],[right,bottom],[left,bottom]]})
                add('institution',value,school_source)
            examination=re.search(r'(?i)secondary school examination',line)
            if examination: add('qualification',examination[0],source)
        table=academic_table(page)
        if table:
            # Replace unsupported generic header/footer tables only on this page.
            tables[:]=[existing for existing in tables if existing.get('page')!=page.number]
            tables.append(table);findings.extend(validate_table(table))
        elif re.search(r'(?i)marks statement',page.text) and re.search(r'(?i)subject|grade',page.text):
            tables[:]=[existing for existing in tables if existing.get('page')!=page.number]
            findings.append(Finding(ruleId='academic.table-unresolved',severity='REVIEW_REQUIRED',message='Academic headers detected but no defensible subject rows reconstructed. Header/footer text was not published as subject data.'))
    academic=[table for table in tables if table.get('tableType')=='academic-subjects']
    if len(academic)==1:
        calc=academic[0]['calculation'];source=Source(text=calc['scope'],method='academic-calculation',page=academic[0]['page'])
        for key,value in [('obtainedMarks',calc['obtained']),('maximumMarks',calc['maximum']),('percentage',calc['percentage'])]:
            if value is not None: add(key,str(value),source,origin='calculated',dtype='decimal')
    present={field.key for field in fields if field.normalized}
    if any(re.search(r'(?i)secondary school examination',page.text) for page in pages):
        irrelevant={'university','specialization','awardDate','cgpa','sgpa','academicSession','division','backlogs','gradingScale','semester','credits','enrollmentNumber'}
        fields[:]=[field for field in fields if field.key not in irrelevant or field.normalized]
        findings[:]=[finding for finding in findings if not(finding.ruleId=='field.missing' and finding.field in irrelevant)]
    findings[:]=[finding for finding in findings if not(finding.ruleId=='field.missing' and finding.field in present)]
    return fields,tables,findings
