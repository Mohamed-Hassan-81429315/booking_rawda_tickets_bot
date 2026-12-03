import io
import re
from datetime import date

from PIL import Image, ImageDraw, ImageFont

_WIDTH, _HEIGHT = 1440, 1920
_GREEN = "#14403a"
_MUTED = "#5b6b67"
_WEEKDAYS = ("الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد")
_MONTHS = (
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
)
_PERIODS = {"morning": "صباحًا", "afternoon": "ظهرًا", "evening": "مساءً"}


def _font(path: str, fallback: str, size: int) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.truetype(fallback, size)


def _draw_centered_arabic(
    draw: ImageDraw.ImageDraw,
    text: str,
    y: int,
    font: ImageFont.FreeTypeFont,
    fill: str,
) -> None:
    draw.text(
        (_WIDTH // 2, y),
        text,
        font=font,
        fill=fill,
        anchor="mm",
        direction="rtl",
        language="ar",
    )


def render_permit_card(
    *,
    name: str,
    reference: str,
    slot_date: date,
    period: str,
    visitors: int,
    qr_png: bytes,
    source: str,
) -> bytes:
    image = Image.new("RGB", (_WIDTH, _HEIGHT), "white")
    draw = ImageDraw.Draw(image)
    arabic = "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf"
    arabic_bold = "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf"
    fallback = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    fallback_bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

    draw.rectangle((0, 0, _WIDTH, 240), fill=_GREEN)
    _draw_centered_arabic(
        draw,
        "بطاقة حجز الروضة الشريفة" if source == "Nusuk_Rawda" else "بطاقة حجز الروضة الشريفة",
        152,
        _font(arabic_bold, fallback_bold, 76),
        "white",
    )

    display_name = name.strip().upper() or "—"
    name_direction = "rtl" if any("\u0600" <= char <= "\u06ff" for char in display_name) else "ltr"
    name_font_path = arabic_bold if name_direction == "rtl" else fallback_bold
    name_fallback = fallback_bold if name_direction == "rtl" else arabic_bold
    name_font = _font(name_font_path, name_fallback, 88)
    while (
        draw.textbbox((0, 0), display_name, font=name_font, direction=name_direction)[2] > _WIDTH - 160
        and name_font.size > 48
    ):
        name_font = _font(name_font_path, name_fallback, name_font.size - 4)
    while draw.textbbox((0, 0), display_name, font=name_font, direction=name_direction)[2] > _WIDTH - 160:
        display_name = display_name[:-1]
    draw.text(
        (_WIDTH // 2, 400),
        display_name,
        font=name_font,
        fill=_GREEN,
        anchor="mm",
        direction=name_direction,
        language="ar" if name_direction == "rtl" else "en",
    )

    date_text = (
        f"{_WEEKDAYS[slot_date.weekday()]}، {slot_date.day} "
        f"{_MONTHS[slot_date.month - 1]}، {_PERIODS.get(period, period)}، {visitors} زائر"
    )
    _draw_centered_arabic(draw, date_text, 510, _font(arabic, fallback, 56), _MUTED)

    qr_top = 670
    if source == "Nusuk_Rawda":
        draw.rounded_rectangle((310, 560, 1130, 640), radius=16, fill="#fff3dc", outline="#e8c77d", width=2)
        _draw_centered_arabic(
            draw,
          "تصريح تم إنشاؤه من نسك",
            600,
            _font(arabic_bold, fallback_bold, 34),
            "#684c12",
        )
        qr_top = 700

    with Image.open(io.BytesIO(qr_png)) as qr:
        qr = qr.convert("RGB").resize((qr.width * 4, qr.height * 4), Image.Resampling.NEAREST)
    frame = (220, qr_top, 1220, qr_top + 1000)
    draw.rectangle(frame, outline="#d5dcd9", width=4)
    image.paste(qr, (_WIDTH // 2 - qr.width // 2, qr_top + (1000 - qr.height) // 2))

    reference_font = _font(
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
        fallback,
        56,
    )
    draw.text((_WIDTH // 2, 1740), reference, font=reference_font, fill=_MUTED, anchor="mm")

    output = io.BytesIO()
    image.save(output, format="PNG", optimize=True)
    return output.getvalue()


def safe_permit_filename(reference: str) -> str:
    safe_reference = re.sub(r"[^A-Za-z0-9._-]", "-", reference).strip(".-")
    return f"permit-{safe_reference or 'booking'}.png"
