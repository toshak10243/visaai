"""Conservative geometry/illumination candidates with invertible source coordinates."""

import cv2
import numpy as np
from PIL import Image, ImageOps

cv2.setNumThreads(2)


def prepare(image):
    from app.core.config import settings

    upright = ImageOps.exif_transpose(image).convert("RGB")
    rgb = np.asarray(upright).copy()
    upright.close()
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    h, w = gray.shape
    transform = np.eye(3, dtype=np.float64)
    messages = []
    operations = []
    blur = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    contrast = float(gray.std())
    brightness = float(gray.mean())
    contrast_range = float(np.percentile(gray, 95) - np.percentile(gray, 0.2))
    ink = float((gray < 220).mean())
    edges = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 60, 160)
    border = np.concatenate(
        [
            edges[: max(1, h // 100)].ravel(),
            edges[-max(1, h // 100) :].ravel(),
            edges[:, : max(1, w // 100)].ravel(),
            edges[:, -max(1, w // 100) :].ravel(),
        ]
    )
    crop_candidate = bool((border > 0).mean() > 0.04)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    quad = None
    for contour in sorted(contours, key=cv2.contourArea, reverse=True)[:8]:
        area = cv2.contourArea(contour) / (h * w)
        polygon = cv2.approxPolyDP(contour, 0.02 * cv2.arcLength(contour, True), True)
        if 0.35 < area < 0.94 and len(polygon) == 4 and cv2.isContourConvex(polygon):
            points = np.asarray(polygon).reshape(-1, 2).astype(np.float32)
            order = np.zeros((4, 2), np.float32)
            s = points.sum(axis=1)
            d = np.diff(points, axis=1)[:, 0]
            order[0] = points[np.argmin(s)]
            order[2] = points[np.argmax(s)]
            order[1] = points[np.argmin(d)]
            order[3] = points[np.argmax(d)]
            if len(np.unique(order, axis=0)) == 4:
                quad = order
                break
    if quad is not None:
        mask = np.zeros_like(gray)
        cv2.fillConvexPoly(mask, quad.astype(np.int32), 255)
        outside = gray[mask == 0]
        inside = gray[mask > 0]
        # A printed table rectangle on white paper is not a page boundary.
        if (
            outside.size == 0
            or float(outside.mean()) > 200
            or float(inside.mean()) < float(outside.mean()) + 20
        ):
            quad = None
    if quad is not None:
        a, b, c, d = quad
        nw = int(max(np.linalg.norm(b - a), np.linalg.norm(c - d)))
        nh = int(max(np.linalg.norm(d - a), np.linalg.norm(c - b)))
        if nw >= 300 and nh >= 300 and nw * nh <= h * w:
            matrix = cv2.getPerspectiveTransform(
                quad, np.float32([[0, 0], [nw - 1, 0], [nw - 1, nh - 1], [0, nh - 1]])
            )
            rgb = cv2.warpPerspective(
                rgb, matrix, (nw, nh), borderValue=(255, 255, 255)
            )
            transform = matrix @ transform
            gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
            operations.append("quadrilateral-perspective-candidate")
            messages.append(
                "Detected page boundary corrected; verify all original content is retained."
            )
    hh, ww = gray.shape
    lines = cv2.HoughLinesP(
        cv2.Canny(gray, 60, 160),
        1,
        np.pi / 180,
        threshold=max(30, ww // 8),
        minLineLength=max(40, ww // 6),
        maxLineGap=12,
    )
    angles = []
    if lines is not None:
        for x1, y1, x2, y2 in np.asarray(lines).reshape(-1, 4):
            angle = float(np.degrees(np.arctan2(y2 - y1, x2 - x1)))
            if abs(angle) < 12:
                angles.append(angle)
    skew = float(np.median(angles)) if len(angles) >= 4 else 0.0
    if 0.5 < abs(skew) < 10 and np.std(angles) < 2.5:
        matrix = cv2.getRotationMatrix2D((ww / 2, hh / 2), skew, 1)
        # Preserve full canvas when rotating, rather than clipping corners.
        cosine, sine = abs(matrix[0, 0]), abs(matrix[0, 1])
        nw = int(hh * sine + ww * cosine)
        nh = int(hh * cosine + ww * sine)
        matrix[0, 2] += nw / 2 - ww / 2
        matrix[1, 2] += nh / 2 - hh / 2
        if nw * nh <= settings.OCR_MAX_RENDER_PIXELS:
            rgb = cv2.warpAffine(rgb, matrix, (nw, nh), borderValue=(255, 255, 255))
            transform = np.vstack([matrix, [0, 0, 1]]) @ transform
            gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
            operations.append("deskew-candidate")
    small = cv2.resize(gray, (min(200, gray.shape[1]), min(200, gray.shape[0])))
    background = cv2.morphologyEx(small, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    shadow_range = float(np.percentile(background, 95) - np.percentile(background, 5))
    if shadow_range > 55 and brightness < 210:
        messages.append(
            "Uneven illumination detected; verify content after shadow normalization."
        )
        illumination = cv2.resize(background, (gray.shape[1], gray.shape[0]))
        normalized = cv2.divide(gray, np.maximum(illumination, 1), scale=240)
        rgb = cv2.cvtColor(normalized, cv2.COLOR_GRAY2RGB)
        operations.append("shadow-normalization-candidate")
    if contrast_range < 40:
        rgb = cv2.cvtColor(
            cv2.createCLAHE(clipLimit=1.5, tileGridSize=(8, 8)).apply(
                cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
            ),
            cv2.COLOR_GRAY2RGB,
        )
        operations.append("CLAHE")
    if min(w, h) < 500:
        messages.append(
            "A higher-resolution complete page may improve extraction; no new detail was invented."
        )
    if blur < 40:
        messages.append("Image may be blurry; upload a sharper photograph.")
    if contrast_range < 40:
        messages.append("Low contrast may hide characters.")
    if brightness < 55:
        messages.append("Image is dark; use even lighting.")
    if ink < 0.0002:
        messages.append("Very little visible content was found.")
    if crop_candidate:
        messages.append("Content may touch the image border; check for cropped text.")
    return Image.fromarray(rgb), {
        "blurLaplacian": round(blur, 2),
        "contrastStd": round(contrast, 2),
        "brightnessMean": round(brightness, 2),
        "contrastRange": round(contrast_range, 2),
        "inkFraction": round(ink, 6),
        "shadowRange": round(shadow_range, 2),
        "status": "LIMITED" if messages else "READABLE",
        "messages": messages,
        "operations": operations,
        "originalWidth": w,
        "originalHeight": h,
        "preparedToOriginal": np.linalg.inv(transform).tolist(),
        "coordinateTransform": "homography-to-EXIF-upright-original",
        "cropAssessment": "possible-border-contact"
        if crop_candidate
        else "not-established",
        "glareAssessment": "not-calibrated; blank paper cannot establish glare",
        "rotationAssessment": "candidate-only; uncalibrated",
    }


def map_point(point, matrix):
    p = np.asarray(matrix, dtype=float) @ np.array([point[0], point[1], 1.0])
    if abs(p[2]) < 1e-9:
        raise ValueError("Invalid source-coordinate homography")
    return [float(p[0] / p[2]), float(p[1] / p[2])]


def photometric_candidate(image):
    """One bounded candidate, not an unconditional replacement or recovered detail."""
    from app.core.config import settings
    if image.width * image.height > settings.OCR_MAX_RENDER_PIXELS:
        raise ValueError('Photometric candidate pixel limit')
    gray = cv2.cvtColor(np.asarray(image.convert('RGB')), cv2.COLOR_RGB2GRAY)
    # Median is bounded to 3x3; threshold preserves coordinates and cannot fill cropped content.
    cleaned = cv2.medianBlur(gray, 3)
    threshold = cv2.adaptiveThreshold(cleaned, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                      cv2.THRESH_BINARY, 31, 12)
    return Image.fromarray(cv2.cvtColor(threshold, cv2.COLOR_GRAY2RGB))
