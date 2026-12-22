"""Additive canonical adapter. References preserve existing OCR v2 compatibility."""
import hashlib


def canonical(result, detected_format):
    blocks = []
    truncated = False
    for page in result.get('pages', []):
        native = page.get('quality', {}).get('logicalBlocks')
        source_blocks = native if native is not None else [dict(
            kind='text-line', text=s['text'], logicalSection=f"page.{page['number']}.line.{i}",
            page=None if page['method'] == 'docx-text' else page['number'],
            bbox=s.get('bbox'), method=s['method']) for i, s in enumerate(page['lines'])]
        for order, source in enumerate(source_blocks):
            if len(blocks) >= 3000:
                truncated = True
                break
            # Text remains in encrypted rawText/pages rather than another full
            # persisted plaintext copy. Block text is bounded source content.
            text = source['text']
            for start in range(0, len(text), 2000):
                if len(blocks) >= 3000:
                    truncated = True
                    break
                item = {**source, 'text': text[start:start+2000], 'readingOrder': len(blocks),
                        'partOffset': start, 'reviewStatus': 'UNCONFIRMED'}
                item['id'] = hashlib.sha256((source['logicalSection']+str(start)+item['text']).encode()).hexdigest()[:24]
                blocks.append(item)
    return dict(schemaVersion='canonical-document-v1', detectedFormat=detected_format,
                documentBinding='Assigned by authenticated backend, never inferred from bytes',
                fullTextRef='rawText', pagesRef='pages', fieldsRef='fields', tablesRef='tables',
                structure=blocks, languagesRef='understanding.languageCandidates', enginesRef='engines',
                warnings=result.get('limitations', []), structureTruncated=truncated,
                contentComplete=False if truncated else result.get('status') == 'COMPLETED',
                durationMs=result['durationMs'], reviewStatus='UNCONFIRMED')
