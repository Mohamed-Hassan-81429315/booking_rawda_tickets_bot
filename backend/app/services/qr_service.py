
import io
import logging

import cv2
import numpy as np
import pymupdf as fitz
from PIL import Image

log = logging.getLogger(__name__)


def _to_bgr(document: bytes, content_type: str) -> list[np.ndarray]:
    """Convert a provider document into OpenCV-compatible images."""

    if not document:
        return []

    if content_type and "application/pdf" in content_type.lower():
        images = []

        try:
            with fitz.open(stream=document, filetype="pdf") as pdf:
                for page in pdf:
                    pix = page.get_pixmap(
                        dpi=250,
                        colorspace=fitz.csRGB,
                        alpha=False,
                    )

                    arr = np.frombuffer(
                        pix.samples,
                        dtype=np.uint8,
                    ).reshape(
                        pix.height,
                        pix.width,
                        3,
                    )

                    images.append(
                        cv2.cvtColor(
                            arr,
                            cv2.COLOR_RGB2BGR,
                        )
                    )

        except Exception:
            log.exception("Unable to extract images from provider PDF")
            return []

        return images

    arr = np.frombuffer(document, dtype=np.uint8)

    img = cv2.imdecode(
        arr,
        cv2.IMREAD_COLOR,
    )

    return [] if img is None else [img]


def _png(img_bgr: np.ndarray) -> bytes:
    """Convert an OpenCV image into PNG bytes."""

    output = io.BytesIO()

    Image.fromarray(
        cv2.cvtColor(
            img_bgr,
            cv2.COLOR_BGR2RGB,
        )
    ).save(
        output,
        format="PNG",
    )

    return output.getvalue()


def _decode_qr(img: np.ndarray) -> tuple[str | None, np.ndarray | None]:
    """Decode QR content using OpenCV's QR detector."""

    detector = cv2.QRCodeDetector()

    # Standard QR decoding.
    text, points, _ = detector.detectAndDecode(img)

    if points is not None and text:
        return text, points

    # Try preprocessing when the original image is difficult to decode.
    gray = cv2.cvtColor(
        img,
        cv2.COLOR_BGR2GRAY,
    )

    enhanced = cv2.createCLAHE(
        clipLimit=2.0,
        tileGridSize=(8, 8),
    ).apply(gray)

    text, points, _ = detector.detectAndDecode(enhanced)

    if points is not None and text:
        return text, points

    return None, None


def _crop_qr(
    img: np.ndarray,
    points: np.ndarray,
) -> bytes | None:
    """Crop the detected QR region while preserving surrounding margins."""

    pts = points.reshape(-1, 2)

    padding = int(
        0.08 * max(
            np.ptp(pts[:, 0]),
            np.ptp(pts[:, 1]),
        )
    )

    height, width = img.shape[:2]

    x0, y0 = np.maximum(
        pts.min(axis=0).astype(int) - padding,
        0,
    )

    x1, y1 = np.minimum(
        pts.max(axis=0).astype(int) + padding,
        [width, height],
    )

    if x1 <= x0 or y1 <= y0:
        return None

    cropped = img[y0:y1, x0:x1]

    if cropped.size == 0:
        return None

    return _png(cropped)


def extract_qr(
    document: bytes,
    content_type: str,
) -> tuple[bytes | None, str | None]:
    """
    Extract the QR image and its original decoded payload from a provider document.

    Returns:
        (qr_png, qr_text) when a QR code is successfully decoded.
        (None, None) when no readable QR code is found.

    The decoded payload is returned unchanged.
    No replacement payload is generated.
    """

    if not document:
        return None, None

    images = _to_bgr(
        document,
        content_type,
    )

    for page_number, img in enumerate(images, start=1):
        text, points = _decode_qr(img)

        if not text or points is None:
            continue

        qr_png = _crop_qr(
            img,
            points,
        )

        if qr_png is None:
            log.warning(
                "QR decoded but image cropping failed on page %s",
                page_number,
            )
            continue

        log.info(
            "QR successfully extracted from provider document page %s",
            page_number,
        )

        return qr_png, text

    log.warning(
        "No readable QR code found in provider document"
    )

    return None, None
