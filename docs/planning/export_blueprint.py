"""Export the local blueprint as a styled, paginated PDF (ReportLab)."""
from pathlib import Path
import re
from html import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'ABROAD_OS_MASTER_BLUEPRINT.md'
OUTPUT = ROOT / 'AbroadOS_Master_Blueprint.pdf'
for name, filename in [('Body', 'calibri.ttf'), ('Body-Bold', 'calibrib.ttf'), ('Body-Italic', 'calibrii.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts') / filename)))
pdfmetrics.registerFontFamily('Body', normal='Body', bold='Body-Bold', italic='Body-Italic', boldItalic='Body-Bold')
NAVY = colors.HexColor('#1B3A6B')
GOLD = colors.HexColor('#C9A84C')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='Text', fontName='Body', fontSize=10, leading=14, spaceAfter=7, textColor=colors.HexColor('#111827')))
styles.add(ParagraphStyle(name='TitleCustom', fontName='Body-Bold', fontSize=25, leading=30, textColor=NAVY, spaceAfter=18))
styles.add(ParagraphStyle(name='Section', fontName='Body-Bold', fontSize=15, leading=19, textColor=NAVY, spaceBefore=17, spaceAfter=9, keepWithNext=True))
styles.add(ParagraphStyle(name='Subsection', fontName='Body-Bold', fontSize=11.5, leading=16, textColor=NAVY, spaceBefore=10, spaceAfter=6, keepWithNext=True))
styles.add(ParagraphStyle(name='Cell', fontName='Body', fontSize=8.3, leading=11, spaceAfter=0, wordWrap='LTR'))
styles.add(ParagraphStyle(name='CellHeader', parent=styles['Cell'], fontName='Body-Bold', textColor=colors.white))
styles.add(ParagraphStyle(name='BulletCustom', parent=styles['Text'], leftIndent=12, firstLineIndent=-8))

def inline(text):
    text = escape(text)
    text = re.sub(r'`([^`]+)`', r'<font color="#1B3A6B">\1</font>', text)
    text = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', text)
    text = re.sub(r'(https://[^\s<>]+)', r'<link href="\1" color="#2563EB">\1</link>', text)
    return text

def footer(canvas, doc):
    canvas.saveState()
    width, _ = A4
    canvas.setStrokeColor(GOLD)
    canvas.line(40, 36, width - 40, 36)
    canvas.setFont('Body', 8)
    canvas.setFillColor(NAVY)
    canvas.drawString(40, 23, 'AbroadOS | Engineering Blueprint | Confidential | 8 December 2026')
    canvas.drawRightString(width - 40, 23, str(doc.page))
    canvas.restoreState()

def architecture():
    rows = [
        ['Student web / later Flutter', 'Staff and advisor workspace'],
        ['NestJS business API: identity, cases, billing, support', ''],
        ['PostgreSQL + private object storage', 'Redis queue + orchestration worker'],
        ['Internal FastAPI AI service', 'Approved rules and source retrieval'],
        ['OCR / language / speech providers', 'Payments / messages / DigiChat / partners'],
    ]
    data = [[Paragraph(inline(c), styles['Cell']) for c in row] for row in rows]
    t = Table(data, colWidths=[257, 257], hAlign='LEFT')
    t.setStyle(TableStyle([('SPAN',(0,1),(1,1)), ('BACKGROUND',(0,0),(-1,-1),colors.HexColor('#F1F3F7')), ('GRID',(0,0),(-1,-1),0.5,colors.HexColor('#CBD5E1')), ('VALIGN',(0,0),(-1,-1),'TOP'), ('LEFTPADDING',(0,0),(-1,-1),9), ('RIGHTPADDING',(0,0),(-1,-1),9), ('TOPPADDING',(0,0),(-1,-1),10), ('BOTTOMPADDING',(0,0),(-1,-1),10)]))
    return [Paragraph('Architecture overview', styles['Subsection']), t, Spacer(1,10)]

def build():
    lines = SOURCE.read_text(encoding='utf-8').splitlines()
    story = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line:
            i += 1
            continue
        if line.startswith('```'):
            i += 1
            while i < len(lines) and not lines[i].strip().startswith('```'):
                i += 1
            story.extend(architecture())
            i += 1
            continue
        if line.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                cells = [c.strip() for c in lines[i].strip().strip('|').split('|')]
                if not all(re.fullmatch(r':?-+:?', c) for c in cells):
                    rows.append(cells)
                i += 1
            count = len(rows[0])
            ratios = {2:[0.28,0.72], 3:[0.19,0.36,0.45], 4:[0.15,0.32,0.26,0.27]}.get(count, [1/count]*count)
            data = [[Paragraph(inline(c), styles['CellHeader' if idx == 0 else 'Cell']) for c in row] for idx,row in enumerate(rows)]
            table = Table(data, colWidths=[514*r for r in ratios], repeatRows=1, hAlign='LEFT')
            table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY), ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#F5F7FA')]), ('GRID',(0,0),(-1,-1),0.4,colors.HexColor('#D9DFE7')), ('VALIGN',(0,0),(-1,-1),'TOP'), ('LEFTPADDING',(0,0),(-1,-1),7), ('RIGHTPADDING',(0,0),(-1,-1),7), ('TOPPADDING',(0,0),(-1,-1),7), ('BOTTOMPADDING',(0,0),(-1,-1),7)]))
            story.extend([table,Spacer(1,10)])
            continue
        if line.startswith('# '):
            story.append(Paragraph(inline(line[2:]), styles['TitleCustom']))
        elif line.startswith('## '):
            story.append(Paragraph(inline(line[3:]), styles['Section']))
        elif line.startswith('### '):
            story.append(Paragraph(inline(line[4:]), styles['Subsection']))
        elif line.startswith('- '):
            story.append(Paragraph('• '+inline(line[2:]), styles['BulletCustom']))
        else:
            story.append(Paragraph(inline(line), styles['Text']))
        i += 1
    doc = SimpleDocTemplate(str(OUTPUT), pagesize=A4, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=49, title='AbroadOS Master Blueprint', author='DigiInk Solutions LLP', subject='Product scope, module catalogue, AI architecture and phased delivery')
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    print(OUTPUT)

if __name__ == '__main__':
    build()
