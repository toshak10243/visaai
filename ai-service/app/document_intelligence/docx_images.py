"""Internal raster relationships only. No external fetch, macro or document execution."""
import hashlib
import io
from PIL import Image
from docx.oxml.ns import qn


def embedded_images(document, max_images=8, max_pixels=12000000):
    images, seen, occurrences, skipped = [], {}, 0, 0
    parts = [(document.part, 'body')]
    seen_parts = {str(document.part.partname)}
    for index, section in enumerate(document.sections):
        for kind in ('header', 'first_page_header', 'even_page_header',
                     'footer', 'first_page_footer', 'even_page_footer'):
            # Linked sections share one XML part. Count each physical occurrence
            # once while preserving all distinct relationships within that part.
            part = getattr(section, kind).part
            name = str(part.partname)
            if name not in seen_parts:
                seen_parts.add(name)
                parts.append((part, f'{kind}-{index}'))
    for part, container in parts:
        for index, blip in enumerate(part.element.xpath('.//a:blip')):
            occurrences += 1
            if occurrences > 32:
                raise ValueError('DOCX image relationship limit')
            if blip.get(qn('r:link')):
                raise ValueError('External raster relationship rejected')
            relationship = blip.get(qn('r:embed'))
            target = part.related_parts.get(relationship)
            if target is None:
                raise ValueError('Missing embedded image relationship')
            if target.content_type not in ('image/png', 'image/jpeg'):
                skipped += 1
                continue
            blob = target.blob
            if len(blob) > 4 * 1024 * 1024:
                raise ValueError('DOCX image byte limit')
            digest = hashlib.sha256(blob).hexdigest()
            reference = {'container': container, 'imageIndex': index}
            if digest in seen:
                seen[digest]['occurrences'].append(reference)
                continue
            if len(images) >= max_images:
                raise ValueError('DOCX embedded image count limit')
            with Image.open(io.BytesIO(blob)) as image:
                if image.format not in ('PNG', 'JPEG') or getattr(image,'n_frames',1)!=1 or image.width*image.height > max_pixels:
                    raise ValueError('DOCX embedded image pixel/format limit')
                image.verify()
            item = {'bytes':blob,'occurrences':[reference],'sha256':digest}
            seen[digest]=item
            images.append(item)
    return images, skipped
