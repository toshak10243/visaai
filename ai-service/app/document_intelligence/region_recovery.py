"""Bounded evidence-only local re-reading. Never silently correct printed values.

Original tokens remain authoritative machine history, not ground truth. Numeric
orientation hypotheses are retained as alternatives for explicit human review.
"""
import math
import re
import time
from PIL import Image, ImageOps

NUMERIC = re.compile(r'^[+\-−]?[\d.,%/: ]+$')


def recover(image, lines, recognize, bounded=lambda: None, max_regions=3):
    observations = []
    started = time.perf_counter()
    def read(candidate):
        try:
            reading, _ = recognize(candidate)
            return reading, None
        except (RuntimeError, ValueError) as error:
            # Optional second reading must not erase a usable primary. Job
            # deadlines/memory failures are not swallowed as successful work.
            return [], type(error).__name__
    for index, token in enumerate(lines):
        if len(observations) >= max_regions or time.perf_counter() - started > 12:
            break
        text = token.get('text', '').strip()
        box = token.get('bbox')
        confidence = token.get('confidence')
        # No value-specific trigger (e.g. 06 or 90). Short numbers can be
        # confidently inverted by a line classifier: confidence is not enough.
        numeric = bool(NUMERIC.fullmatch(text)) and any(c.isdigit() for c in text)
        short_numeric = numeric and sum(c.isdigit() for c in text) <= 3
        # Compact printed identifiers like S17 are not missing word spaces.
        # Long fused word/digit boundaries warrant a second reading only.
        fused = bool(re.search(r'[A-Za-z]{4,}\d', text))
        # Avoid creating a new unlabelled copy of potentially sensitive account
        # or identity numbers. Their original encrypted document is available
        # through the existing authorized preview/review, not this helper.
        if sum(c.isdigit() for c in text) >= 8:
            continue
        if not box or len(box) != 4 or not (numeric and (short_numeric or confidence is None or confidence < .94) or fused):
            continue
        points = [v for p in box for v in p]
        if len(points) != 8 or not all(math.isfinite(v) for v in points):
            continue
        x0 = max(0, math.floor(min(p[0] for p in box)) - 5)
        y0 = max(0, math.floor(min(p[1] for p in box)) - 5)
        x1 = min(image.width, math.ceil(max(p[0] for p in box)) + 5)
        y1 = min(image.height, math.ceil(max(p[1] for p in box)) + 5)
        if x1 <= x0 or y1 <= y0 or (x1-x0)*(y1-y0) > 300000:
            continue
        bounded()
        alternatives = []
        with image.crop((x0, y0, x1, y1)) as crop:
            scale = min(2, (1200000 / max(1, crop.width*crop.height)) ** .5)
            with crop.resize((max(1, round(crop.width*scale)), max(1, round(crop.height*scale))), Image.Resampling.LANCZOS) as enlarged:
                with ImageOps.autocontrast(enlarged.convert('RGB')) as adjusted:
                    reading, error_class = read(adjusted)
                    alternatives.append(dict(operation='crop-upscale-autocontrast', tokens=reading,
                        coordinateFrame='region-upscaled', scale=scale, unavailable=error_class))
                    # Inspect an orientation hypothesis, never auto-select its
                    # number. 180 degrees can turn 90 into 06 with high scores.
                    if numeric and time.perf_counter()-started <= 12:
                        bounded()
                        with adjusted.transpose(Image.Transpose.ROTATE_180) as rotated:
                            reading, error_class = read(rotated)
                            alternatives.append(dict(operation='crop-upscale-rotate180', tokens=reading,
                                coordinateFrame='region-upscaled-rotated180', scale=scale, unavailable=error_class))
        observations.append(dict(tokenIndex=index, original=dict(token),
            originalRegion=[x0,y0,x1,y1], alternatives=alternatives,
            selected=False, reviewRequired=True,
            reason='SHORT_OR_UNCERTAIN_NUMERIC' if numeric else 'POSSIBLE_FUSED_IDENTIFIER',
            limitation='No inferred spaces, digit substitutions, or automatic numeric correction.'))
    return dict(attemptedRegions=len(observations), maxRegions=max_regions,
        observations=observations, durationMs=round((time.perf_counter()-started)*1000, 2),
        automaticReplacement=False)
