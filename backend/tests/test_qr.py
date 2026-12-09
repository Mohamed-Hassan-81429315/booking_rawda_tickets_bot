import pymupdf as fitz

from app.services.providers.https://services.nusuk.sa/nusuk-svc import NusukRawdaProvider
from app.services.providers.base import Slot
from app.services.qr_service import extract_qr
from datetime import date


def test_qr_from_image_and_pdf():
    res = NusukRawdaProvider().book("https://services.nusuk.sa/nusuk-svc-token-x", Slot("s", date(2026, 12, 1), "morning", 4), 1)
    png, text = extract_qr(res.document, "image/png")
    assert png and text.startswith("https://services.nusuk.sa/nusuk-svc-")

    pdf = fitz.open()
    page = pdf.new_page()
    page.insert_image(fitz.Rect(100, 100, 400, 400), stream=res.document)
    png2, text2 = extract_qr(pdf.tobytes(), "application/pdf")
    assert png2 and text2 == text


def test_no_qr_returns_none():
    assert extract_qr(b"not an image", "image/png") == (None, None)
