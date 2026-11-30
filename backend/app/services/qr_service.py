import io

import cv2
import pymupdf as fitz  # PyMuPDF
import numpy as np
from PIL import Image


def _to_bgr(document: bytes, content_type: str) -> list[np.ndarray]:
    if content_type == "application/pdf":
        images = []
        with fitz.open(stream=document, filetype="pdf") as pdf:
            for page in pdf:
                pix = page.get_pixmap(dpi=200, colorspace=fitz.csRGB)
                arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)
                images.append(cv2.cvtColor(arr, cv2.COLOR_RGB2BGR))
        return images
    arr = np.frombuffer(document, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    return [] if img is None else [img]


def _png(img_bgr: np.ndarray) -> bytes:
    out = io.BytesIO()
    Image.fromarray(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)).save(out, format="PNG")
    return out.getvalue()


def extract_qr(document: bytes, content_type: str) -> tuple[bytes | None, str | None]:
    """Return (cropped QR PNG, decoded text). (None, None) when no QR is found."""
    detector = cv2.QRCodeDetector()
    for img in _to_bgr(document, content_type):
        text, points, _ = detector.detectAndDecode(img)
        if points is None or not text:
            continue
        pts = points.reshape(-1, 2)
        pad = int(0.08 * max(np.ptp(pts[:, 0]), np.ptp(pts[:, 1])))
        h, w = img.shape[:2]
        x0, y0 = np.maximum(pts.min(axis=0).astype(int) - pad, 0)
        x1, y1 = np.minimum(pts.max(axis=0).astype(int) + pad, [w, h])
        return _png(img[y0:y1, x0:x1]), text
    return None, None
