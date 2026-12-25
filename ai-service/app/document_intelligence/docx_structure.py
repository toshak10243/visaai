"""Bounded native Word block extraction. No rendering, network or remote code."""
from docx.text.paragraph import Paragraph
from docx.table import Table
from docx.oxml.ns import qn
from .docx_tables import table_tree


def extract(doc):
    chunks, tables, blocks, warnings = [], [], [], []
    seen_parts = set()

    def add(text, kind, path, level=None):
        if not text.strip():
            return
        if len(blocks) >= 2000 or sum(map(len, chunks)) + len(text) > 50000:
            raise ValueError('DOCX content bound reached; extraction not published as complete')
        chunks.append(text)
        blocks.append(dict(kind=kind, text=text, logicalSection=path,
                           headingLevel=level, page=None, bbox=None, method='docx-text'))

    def walk(part, path):
        for i, block in enumerate(part.iter_inner_content()):
            location = f'{path}.{i}'
            if isinstance(block, Paragraph):
                style = block.style.name if block.style else ''
                level = int(style.split()[-1]) if style.startswith('Heading ') and style.split()[-1].isdigit() else None
                numbering = block._p.find('.//' + qn('w:numPr')) is not None
                # python-docx paragraph.text includes hyperlink display text.
                add(block.text, 'heading' if level else 'list' if numbering else 'paragraph', location, level)
                # Textboxes are not part of ordinary paragraph.text. Preserve
                # their explicit printed text separately, never invent position.
                for j, box in enumerate(block._p.iter(qn('w:txbxContent'))):
                    text = '\n'.join(''.join(t.text or '' for t in p.iter(qn('w:t')))
                                     for p in box.iter(qn('w:p')))
                    add(text, 'textbox', f'{location}.textbox.{j}')
                    if 'Floating textboxes have logical XML order only, not rendered reading order.' not in warnings:
                        warnings.append('Floating textboxes have logical XML order only, not rendered reading order.')
            elif isinstance(block, Table):
                parsed = table_tree(block, location)
                if len(tables) + len(parsed) > 100:
                    raise ValueError('DOCX table count limit')
                tables.extend(parsed)
                for table in parsed:
                    add(' | '.join(table['headers']), 'table-header', table['docxPath'])
                    for ri, row in enumerate(table['rows']):
                        add(' | '.join(row['cells']), 'table-row', f"{table['docxPath']}.row.{ri}")

    for si, section in enumerate(doc.sections):
        for kind in ('header', 'first_page_header', 'even_page_header'):
            part = getattr(section, kind)
            if part.part.partname not in seen_parts:
                seen_parts.add(part.part.partname)
                walk(part, f'section.{si}.{kind}')
    walk(doc, 'body')
    for si, section in enumerate(doc.sections):
        for kind in ('footer', 'first_page_footer', 'even_page_footer'):
            part = getattr(section, kind)
            if part.part.partname not in seen_parts:
                seen_parts.add(part.part.partname)
                walk(part, f'section.{si}.{kind}')
    # Existing ZIP/XML inspection has already denied unsafe external entities,
    # active content and external relationships. Notes are explicit XML text.
    from lxml import etree
    for part in doc.part.package.parts:
        name = str(part.partname)
        if name.endswith(('/footnotes.xml', '/endnotes.xml')):
            tree = etree.fromstring(part.blob, etree.XMLParser(resolve_entities=False, no_network=True))
            for i, node in enumerate(tree):
                # Word's separator/continuationSeparator notes are layout
                # machinery, not user footnote/endnote content (often id 0).
                if node.get(qn('w:id'), '').startswith('-') or node.get(qn('w:type')) in ('separator', 'continuationSeparator'):
                    continue
                text = '\n'.join(''.join(t.text or '' for t in p.iter(qn('w:t'))) for p in node.iter(qn('w:p')))
                add(text, 'note', f'{name}.{i}')
    if any(True for _ in doc.element.iter(qn('w:altChunk'))):
        warnings.append('Unsupported alternate content was not executed or imported; inspect original.')
    warnings.append('Word drawings and floating objects are not rendered; logical order is not visual pagination.')
    return chunks, tables, blocks, warnings
