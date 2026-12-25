"""Bounded hybrid pipeline, one page at a time; no external AI or document-driven actions."""

import io
import time
from PIL import Image
from app.core.config import settings
from .contracts import Page, Result, Source, ExtractedField, Finding
from .engines import recognize
from .parsers import structured


def quality_and_prepare(image):
    from .preprocessing import prepare

    return prepare(image)


def group_ocr_rows(lines):
    import statistics
    slopes=[]
    for item in lines:
        box=item.get('bbox')
        if box and len(box)==4:
            dx=box[1][0]-box[0][0];dy=box[1][1]-box[0][1]
            height=max(p[1] for p in box)-min(p[1] for p in box)
            if dx>max(60,height*2) and abs(dy/dx)<.15:
                slopes.append(dy/dx)
    slope=statistics.median(slopes) if len(slopes)>=3 else 0
    # Axis-aligned OCR boxes can have zero top-edge slope on a slanted page.
    # Estimate a second baseline from neighbouring, similarly sized tokens.
    # Bounded work; coordinates and the original token objects are untouched.
    positioned=[]
    for item in lines:
        box=item.get('bbox')
        if box:
            positioned.append((sum(p[0] for p in box)/len(box),sum(p[1] for p in box)/len(box),
                               max(p[1] for p in box)-min(p[1] for p in box)))
    positioned.sort(key=lambda p:p[1]);pair_slopes=[]
    for i,(x,y,h) in enumerate(positioned):
        for xx,yy,hh in positioned[i+1:i+41]:
            if yy-y > max(h,hh)*.9:break
            dx=xx-x
            if abs(dx)>max(200,4*max(h,hh)) and min(h,hh)>0 and max(h,hh)/min(h,hh)<1.7:
                value=(yy-y)/dx
                if abs(value)<.06:pair_slopes.append(value)
    if len(pair_slopes)>=6:slope=statistics.median(pair_slopes)
    # Do not merge different vertical text lines into a fictitious horizontal table row.
    boxed = [x for x in lines if x.get("bbox")]
    if (
        boxed
        and sum(
            max(p[1] for p in x["bbox"]) - min(p[1] for p in x["bbox"])
            > 1.5 * (max(p[0] for p in x["bbox"]) - min(p[0] for p in x["bbox"]))
            for x in boxed
        )
        > len(boxed) / 2
    ):
        return lines
    rows = []
    for item in lines:
        box = item.get("bbox")
        y = sum(p[1]-slope*p[0] for p in box) / len(box) if box else None
        h = max(p[1] for p in box) - min(p[1] for p in box) if box else 0
        target = next(
            (
                r
                for r in rows[-5:]
                if y is not None
                and r["y"] is not None
                and abs(y - r["y"]) < max(5, h * 0.5)
            ),
            None,
        )
        if target:
            target["items"].append(item)
        else:
            rows.append({"y": y, "items": [item]})
    output = []
    for row in rows:
        items = sorted(
            row["items"], key=lambda x: min(p[0] for p in x["bbox"]) if x["bbox"] else 0
        )
        if len(items) == 1:
            output.append(items[0])
            continue
        boxes = [p for x in items for p in (x["bbox"] or [])]
        bounds = (
            [
                [min(p[0] for p in boxes), min(p[1] for p in boxes)],
                [max(p[0] for p in boxes), min(p[1] for p in boxes)],
                [max(p[0] for p in boxes), max(p[1] for p in boxes)],
                [min(p[0] for p in boxes), max(p[1] for p in boxes)],
            ]
            if boxes
            else None
        )
        # Cell boundaries are inferred from detected line fragments and require review.
        output.append(
            {
                "text": " | ".join(x["text"] for x in items),
                "bbox": bounds,
                "confidence": min(
                    x["confidence"] for x in items if x["confidence"] is not None
                )
                if any(x["confidence"] is not None for x in items)
                else None,
                "method": items[0]["method"] + "-row-grouping",
                "fragments": [{key:item.get(key) for key in ('text','bbox','confidence','method')} for item in items[:32]],
            }
        )
    return output


def analyze(data, selected, progress=lambda stage, page, total: None):
    from .multi_engine import selective
    started = time.perf_counter()
    result = analyze_local(data, selected, progress)
    local_finished = time.perf_counter()
    if local_finished - started > 120:
        result['multiEngine'] = {'status': 'TIME_LIMIT_REVIEW_REQUIRED', 'fields': [], 'tables': []}
        from .canonical import canonical
        result['canonical'] = canonical(result, 'pdf' if data.startswith(b'%PDF') else 'docx' if data.startswith(b'PK') else 'png' if data.startswith(b'\x89PNG') else 'jpeg')
        return result
    result = selective(data, selected, result, settings)
    finished = time.perf_counter()
    result.setdefault('timings', {})['secondaryOrchestrationMs'] = round((finished - local_finished) * 1000, 2)
    result['durationMs'] = round((finished - started) * 1000, 2)
    from .canonical import canonical
    result['canonical'] = canonical(result, 'pdf' if data.startswith(b'%PDF') else 'docx' if data.startswith(b'PK') else 'png' if data.startswith(b'\x89PNG') else 'jpeg')
    return result


def analyze_local(data, selected, progress=lambda stage, page, total: None):
    from app.api.v1.endpoints.documents import inspect_document_bytes
    from .engines import package_version

    started = time.perf_counter()
    info = inspect_document_bytes(data, vault=True)
    max_pages = settings.OCR_MAX_PAGES
    max_pixels = settings.OCR_MAX_RENDER_PIXELS
    max_total = settings.OCR_MAX_TOTAL_PIXELS
    timeout = settings.OCR_JOB_TIMEOUT_SECONDS
    if not (
        1 <= max_pages <= 50
        and 100000 <= max_pixels <= 20000000
        and max_pixels <= max_total <= 250000000
        and 10 <= timeout <= 600
    ):
        raise ValueError("Invalid OCR limits")
    pages = []
    engines = {}
    tables = []
    limitations = [
        "Extraction does not verify issuer authenticity.",
        "Template parsers are conservative; unsupported layouts require manual review.",
        "Direct PDF text layers are not independently visually authenticated.",
    ]
    total_pixels = 0
    pdf = None

    def bounded():
        if time.perf_counter() - started > timeout:
            raise TimeoutError("OCR job duration limit")

    def page_from_image(image, number, total):
        nonlocal total_pixels
        bounded()
        progress("QUALITY_ANALYSIS", number, total)
        if image.width * image.height > max_pixels:
            raise ValueError("Page rendering limit")
        total_pixels += image.width * image.height
        if total_pixels > max_total:
            raise ValueError("Total rendering limit")
        preparation_started = time.perf_counter()
        prepared, quality = quality_and_prepare(image)
        quality['timings'] = {'preprocessingMs': round((time.perf_counter() - preparation_started) * 1000, 2),
                              'recognitionMs': 0, 'recognitionCalls': 0}
        total_pixels += max(
            0, prepared.width * prepared.height - image.width * image.height
        )
        if prepared.width * prepared.height > max_pixels or total_pixels > max_total:
            prepared.close()
            raise ValueError("Preprocessing pixel limit")
        try:
            progress("EXTRACTING", number, total)
            t = time.perf_counter()
            def measured_recognize(value):
                recognition_started = time.perf_counter()
                reading, engine_metadata = recognize(value)
                quality['timings']['recognitionMs'] += round((time.perf_counter() - recognition_started) * 1000, 2)
                quality['timings']['recognitionCalls'] += 1
                return reading, engine_metadata

            lines, metadata = measured_recognize(prepared)
            engines[metadata["name"]] = metadata

            def recognition_score(items):
                weights = [max(1, len(x["text"].strip())) for x in items]
                return sum(
                    (x["confidence"] or 0) * w for x, w in zip(items, weights)
                ) / max(1, sum(weights))

            rotation = 0
            best = recognition_score(lines)
            if best < 0.82 and quality.get("inkFraction", 0) > 0.0001:
                from .preprocessing import photometric_candidate
                bounded()
                candidate_image = photometric_candidate(prepared)
                try:
                    candidate_lines, _ = measured_recognize(candidate_image)
                finally:
                    candidate_image.close()
                candidate_score = recognition_score(candidate_lines)
                baseline_chars = sum(len(x['text']) for x in lines)
                candidate_chars = sum(len(x['text']) for x in candidate_lines)
                selected_candidate = candidate_score > best + 0.03 and candidate_chars >= max(1, baseline_chars * .8)
                quality['photometricCandidate'] = {'attempted': True, 'selected': selected_candidate,
                    'method': '3x3-median-adaptive-gaussian-threshold', 'reviewRequired': True}
                if selected_candidate:
                    lines = candidate_lines
                    best = candidate_score
                    quality['operations'].append('recognition-selected-threshold-candidate')
            if best < 0.82 and quality.get("inkFraction", 0) > 0.0001:
                # Try a bounded orientation search only when actual recognition is weak.
                for angle, operation in [
                    (90, Image.Transpose.ROTATE_90),
                    (180, Image.Transpose.ROTATE_180),
                    (270, Image.Transpose.ROTATE_270),
                ]:
                    bounded()
                    rotated = prepared.transpose(operation)
                    try:
                        candidates, _ = measured_recognize(rotated)
                    finally:
                        rotated.close()
                    score = recognition_score(candidates)
                    if score > best + 0.02:
                        lines = candidates
                        best = score
                        rotation = angle
            # Evidence-only region recovery uses the same selected orientation.
            # Do not alter primary text/tables or fabricate corrected values.
            from .region_recovery import recover
            from .engines import recognize_region
            def measured_region(value):
                recognition_started = time.perf_counter()
                reading, engine_metadata = recognize_region(value)
                quality['timings']['recognitionMs'] += round((time.perf_counter()-recognition_started)*1000, 2)
                quality['timings']['recognitionCalls'] += 1
                return reading, engine_metadata
            if rotation:
                operation = {90: Image.Transpose.ROTATE_90, 180: Image.Transpose.ROTATE_180,
                             270: Image.Transpose.ROTATE_270}[rotation]
                with prepared.transpose(operation) as recovery_image:
                    quality['regionRecovery'] = recover(recovery_image, lines, measured_region, bounded)
            else:
                quality['regionRecovery'] = recover(prepared, lines, measured_region, bounded)
            quality['regionRecovery']['coordinateFrame'] = 'prepared-selected-orientation'
            if not any(token in selected.lower() for token in ("resume", "cv")):
                lines = group_ocr_rows(lines)
            if rotation:
                w, h = prepared.size

                def original(point):
                    x, y = point
                    if rotation == 90:
                        return [w - 1 - y, x]
                    if rotation == 180:
                        return [w - 1 - x, h - 1 - y]
                    return [y, h - 1 - x]

                for line in lines:
                    for element in [line,*line.get('fragments',[])]:
                        if element.get('bbox'):
                            element['bbox'] = [original(p) for p in element['bbox']]
            from .preprocessing import map_point

            for line in lines:
                for element in [line,*line.get('fragments',[])]:
                    if element.get('bbox'):
                        element['bbox'] = [map_point(point, quality['preparedToOriginal']) for point in element['bbox']]
            quality["orientationRecoveryDegrees"] = rotation
            sources = []
            offset = 0
            for item in lines:
                text = item["text"][:2000]
                sources.append(
                    Source(
                        page=number,
                        span=(offset, offset + len(text)),
                        **{**item, "text": text},
                    )
                )
                offset += len(text) + 1
            text = "\n".join(x.text for x in sources)
            if len(text) > 50000:
                raise ValueError("Page text limit")
            return Page(
                number=number,
                method=metadata["name"],
                width=quality["originalWidth"],
                height=quality["originalHeight"],
                text=text,
                lines=sources,
                quality=quality,
                durationMs=round((time.perf_counter() - t) * 1000, 2),
            )
        finally:
            prepared.close()

    try:
        if info["mime"] == "application/pdf":
            import pypdfium2 as pdfium

            pdf = pdfium.PdfDocument(data)
            count = len(pdf)
            if count > max_pages:
                raise ValueError("OCR page limit")
            for number in range(1, count + 1):
                bounded()
                progress("PREPARING", number, count)
                page_started = time.perf_counter()
                page = pdf[number - 1]
                try:
                    tp = page.get_textpage()
                    try:
                        text = tp.get_text_range().replace("\r\n", "\n").strip()
                    finally:
                        tp.close()
                    reliable = (
                        len(text) >= 20
                        and sum(c.isprintable() or c.isspace() for c in text)
                        / max(1, len(text))
                        > 0.95
                    )
                    text_layer_warning = None
                    if reliable:
                        width, height = page.get_size()
                        import itertools

                        for obj in itertools.islice(
                            page.get_objects(
                                filter=[pdfium.raw.FPDF_PAGEOBJ_IMAGE], max_depth=3
                            ),
                            201,
                        ):
                            left, bottom, right, top = obj.get_bounds()
                            if (
                                abs((right - left) * (top - bottom))
                                > width * height * 0.5
                            ):
                                reliable = False
                                text_layer_warning = "Large raster background with embedded text: visible page OCR used instead of trusting the text layer."
                                break
                        if reliable:
                            import numpy as np

                            thumbnail = page.render(
                                scale=min(0.75, (1000000 / (width * height)) ** 0.5)
                            )
                            try:
                                preview = thumbnail.to_pil()
                                try:
                                    ink = float(
                                        (np.asarray(preview.convert("L")) < 220).mean()
                                    )
                                finally:
                                    preview.close()
                            finally:
                                thumbnail.close()
                            if ink < 0.00001:
                                reliable = False
                                text_layer_warning = "Text layer has no visible ink; rendered-page OCR required."
                    if reliable:
                        if len(text) > 50000:
                            raise ValueError("Page text limit")
                        from .pdf_layout import text_sources
                        coordinate_page = page.get_textpage()
                        try:
                            sources = text_sources(coordinate_page, text, number, width, height)
                        finally:
                            coordinate_page.close()
                        pages.append(
                            Page(
                                number=number,
                                method="pdf-text",
                                width=round(width), height=round(height),
                                quality={"readingOrder":"coordinate-section-bands","rawOrderPreserved":True},
                                text=text,
                                lines=sources,
                                durationMs=round(
                                    (time.perf_counter() - page_started) * 1000, 2
                                ),
                            )
                        )
                        engines["pdfium"] = {
                            "name": "pdfium-text",
                            "version": package_version("pypdfium2"),
                            "model": None,
                        }
                        progress("EXTRACTING", number, count)
                    else:
                        width, height = page.get_size()
                        scale = min(
                            250 / 72, ((max_pixels * 0.98) / (width * height)) ** 0.5
                        )
                        bitmap = page.render(scale=scale)
                        try:
                            image = bitmap.to_pil()
                            try:
                                parsed = page_from_image(image, number, count)
                                if text_layer_warning:
                                    parsed.quality.setdefault("messages", []).append(
                                        text_layer_warning
                                    )
                                pages.append(parsed)
                            finally:
                                image.close()
                        finally:
                            bitmap.close()
                finally:
                    page.close()
        elif data.startswith(b"PK\x03\x04"):
            from docx import Document
            from docx.text.paragraph import Paragraph
            from docx.table import Table

            doc = Document(io.BytesIO(data))
            from .docx_structure import extract
            chunks, tables, logical_blocks, warnings = extract(doc)
            limitations.extend(warnings)
            text = "\n".join(chunks)
            if len(text) > 50000:
                raise ValueError("DOCX text limit")
            pages.append(
                Page(
                    number=1,
                    method="docx-text",
                    quality={'logicalBlocks': logical_blocks},
                    text=text,
                    lines=[
                        Source(page=None, text=s[offset:offset+2000], method="docx-text")
                        for s in chunks for offset in range(0,len(s),2000)
                    ],
                    durationMs=round((time.perf_counter() - started) * 1000, 2),
                )
            )
            engines["docx"] = {
                "name": "python-docx",
                "version": package_version("python-docx"),
                "model": None,
            }
            from .docx_images import embedded_images
            embedded, skipped = embedded_images(doc, min(8,max_pages-1), max_pixels)
            for index, item in enumerate(embedded):
                bounded()
                with Image.open(io.BytesIO(item['bytes'])) as image:
                    embedded_page=page_from_image(image,index+2,len(embedded)+1)
                embedded_page.quality['docxImage']={'occurrences':item['occurrences'],'sha256':item['sha256'],'logicalImage':index+1}
                embedded_page.quality.setdefault('messages',[]).append('Embedded image coordinates refer to this image, not a rendered Word page.')
                pages.append(embedded_page)
            if skipped:
                limitations.append('Unsupported embedded image formats were not executed or rendered; inspect the original DOCX.')
            limitations.append(
                "DOCX has logical text and embedded-image blocks, not rendered pagination. Embedded raster readings require review against the original."
            )
            progress("EXTRACTING", 1, 1)
        else:
            with Image.open(io.BytesIO(data)) as image:
                pages.append(page_from_image(image, 1, 1))
        progress("VALIDATING", len(pages), len(pages))
        extraction_finished = time.perf_counter()
        kind, evidence, fields, tables, findings = structured(pages, selected, tables)
        for page in pages:
            if page.quality.get('regionRecovery', {}).get('attemptedRegions'):
                findings.append(Finding(ruleId='ocr.region-alternatives', severity='REVIEW_REQUIRED',
                    message=f'Page {page.number}: local region alternatives are available. Primary values were not automatically replaced; compare with the original.'))
        if kind == 'academic':
            from .academic import extract_academic
            fields,tables,findings=extract_academic(pages,fields,tables,findings)
        from .parsers import page_classifications
        page_types=page_classifications(pages, selected)
        from .tables import enrich_tables
        from .spatial_tables import reconstruct

        tables = enrich_tables(reconstruct(pages, tables), pages)
        text = "\n".join(p.text for p in pages)
        if len(text) > 250000:
            raise ValueError(
                "Document text limit; extraction not published as complete"
            )
        if kind == "financial" or any(p['detectedType']=='financial' for p in page_types):
            # Minimize account identifiers in ordinary text/line responses; originals remain only in encrypted source file.
            from .privacy import mask_identifiers, redact_tree

            redact = mask_identifiers
            text = redact(text)
            for page in pages:
                page.text = redact(page.text)
                if page.quality.get('regionRecovery'):
                    page.quality['regionRecovery'] = redact_tree(page.quality['regionRecovery'])
                if page.quality.get('logicalBlocks'):
                    page.quality['logicalBlocks'] = redact_tree(page.quality['logicalBlocks'])
                for line in page.lines:
                    line.text = redact(line.text)
                    line.span = None
                    for fragment in line.fragments:
                        fragment.text = redact(fragment.text)
            for field in fields:
                if field.source:
                    field.source.span = None
                    field.source.text = redact(field.source.text)
                    for fragment in field.source.fragments:
                        fragment.text = redact(fragment.text)
                if field.original:
                    field.original = redact(field.original)
            tables = redact_tree(tables)
        partial = (
            not text.strip()
            or kind == "UNKNOWN"
            or any(p.quality.get("status") == "LIMITED" for p in pages)
            or any(table.get('rowLimitReached') or table.get('sourceLineLimitReached') for table in tables)
        )
        if any(table.get('rowLimitReached') or table.get('sourceLineLimitReached') for table in tables):
            limitations.append('Table candidate bounds reached; review complete page text for omitted rows or unsupported relationships.')
        if kind == "UNKNOWN":
            limitations.append(
                "UNKNOWN classification; evidence-backed generic candidates require review, not a specialized authenticity assessment."
            )
        resume = None
        if kind == 'resume':
            from .resume import parse_resume, pdf_link_candidates
            resume = parse_resume(pages)
            skill_sources = resume.get('sectionSources', {}).get('skills', [])
            if skill_sources:
                # Complete printed content from every recognized skills section,
                # separately from the normalized/deduplicated structured list.
                skill_text = '\n'.join(source['text'] for source in skill_sources)
                fields = [field for field in fields if field.key != 'skillsText']
                fields.append(ExtractedField(key='skillsText',label='Skills text',original=skill_text[:2000],normalized=skill_text[:2000],source=Source(text=skill_text[:2000],method='section-text',page=skill_sources[0]['page'] if len({source['page'] for source in skill_sources})==1 else None)))
                if len(skill_text) > 2000:
                    findings.append(Finding(ruleId='resume.skills-text-limit',field='skillsText',severity='REVIEW_REQUIRED',message='Combined skills exceed the structured text limit; full original page text and section evidence remain available for review.'))
            if pdf is not None:
                for link in pdf_link_candidates(pdf):
                    if link not in resume['professionalLinks'] and len(resume['professionalLinks']) < 20:
                        resume['professionalLinks'].append(link)
                resume['limitations'].append('PDF URI annotations are untrusted document metadata, not verified professional identities; links were not opened.')
        from .understanding import understand, generic_fields
        understanding = understand(pages)
        if kind == 'UNKNOWN' and not any(f.ruleId == 'document.mixed-bundle' for f in findings):
            fields = generic_fields(understanding, fields)
        language = 'mixed-hi-latin' if len(understanding['languageCandidates']) > 1 else 'hi' if 'hi' in understanding['languageCandidates'] else 'undetermined'
        return Result(
            selectedType=selected,
            detectedType=kind,
            classificationEvidence=evidence,
            pageClassifications=page_types,
            pages=pages,
            pageCount=None if data.startswith(b"PK") else len(pages),
            rawText=text,
            fields=fields,
            tables=tables,
            resume=resume,
            understanding=understanding,
            language=language,
            timings={'localExtractionMs': round((extraction_finished - started) * 1000, 2),
                     'parsingValidationMs': round((time.perf_counter() - extraction_finished) * 1000, 2)},
            findings=findings,
            engines=list(engines.values()),
            durationMs=round((time.perf_counter() - started) * 1000, 2),
            status="PARTIAL" if partial else "COMPLETED",
            limitations=limitations,
        ).model_dump()
    finally:
        if pdf is not None:
            pdf.close()
