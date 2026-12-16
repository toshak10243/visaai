"""Selective local re-reading with explicit coverage; original bytes stay intact."""
import io
import math
from PIL import Image, ImageOps


def secondary_input(data, result, hindi):
    scope = {'kind':'FULL_DOCUMENT','reviewRequired':True}
    if not hindi or len(result['pages']) != 1 or data.startswith((b'%PDF', b'PK')):
        return data, scope
    # A supported subject table already carries row checks. Hindi review can
    # target the printed identity/header band instead of re-reading all valid
    # numeric rows. Never crop when any primary table row is unresolved.
    tables = [table for table in result['tables'] if table.get('tableType') == 'academic-subjects']
    rows = [row for table in tables for row in table.get('rows', [])]
    if not rows or any(not row.get('academicChecks') or any(check['outcome'] != 'PASS' for check in row['academicChecks']) for row in rows):
        return data, scope
    if any(table.get('alignmentRejected', 0) for table in tables):
        return data, scope
    boxes = [(row.get('source') or {}).get('bbox') for row in rows]
    if not all(boxes):
        return data, scope
    first_row_y = min(point[1] for box in boxes for point in box)
    if not math.isfinite(first_row_y):
        return data, scope
    with Image.open(io.BytesIO(data)) as original:
        with ImageOps.exif_transpose(original) as upright:
            page = result['pages'][0]
            if (upright.width, upright.height) != (page['width'], page['height']):
                return data, scope
            bottom = max(1, int(first_row_y) - 5)
            if not 100 < bottom < upright.height * .7:
                return data, scope
            with upright.crop((0, 0, upright.width, bottom)) as crop:
                output = io.BytesIO();crop.save(output,format='PNG')
            if output.tell() > 5242880:
                return data, scope
            return output.getvalue(), {'kind':'HEADER_REGION','page':1,
                'bbox':[0,0,upright.width,bottom], 'originalWidth':upright.width,
                'originalHeight':upright.height,'coordinateMapping':'EXIF-upright original; no resize or origin translation',
                'coverage':'Only the header band is re-read. Subject rows retain primary evidence; this is not full-document engine agreement.',
                'reviewRequired':True}
