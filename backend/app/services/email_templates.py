from html import escape
from urllib.parse import quote

from app.core.config import get_settings

BRAND_AR = "حجز الروضة الشريفة"
BRAND_EN = "Booking Rawda"
_FONT = "Tahoma,'Segoe UI',Arial,sans-serif"
_GREEN, _GOLD = "#0b4f3c", "#c9a24d"
_DISCLAIMER = ""


def _action_url(path: str) -> str | None:
    settings = get_settings()
    base_url = settings.frontend_url.rstrip("/")
    if settings.is_production and not base_url.startswith("https://"):
        return None
    return f"{base_url}{path}"


def _render(
    *,
    subject: str,
    recipient_name: str,
    intro: str,
    code: str,
    minutes: int,
    reason: str,
    action_url: str | None,
    action_label: str,
) -> tuple[str, str, str]:
    title = "رمز التحقق الخاص بك"
    greeting = f"مرحبًا {recipient_name.strip() or 'عميلنا الكريم'}،"
    action_text = f"\n{action_label}:\n{action_url}\n" if action_url else ""
    text = (
        f"{greeting}\n\n{intro}\n\n"
        "رمز التحقق:\n"
        f"{code}\n\n"
        f"ينتهي هذا الرمز خلال {minutes} دقائق، ويُستخدم مرة واحدة فقط.\n"
        "لا تشارك الرمز أو رابط التحقق مع أي شخص. لن نطلب منك إرساله إلينا.\n"
        f"{action_text}\n"
        f"{reason}\n\n"
        f"مع تحياتنا،\nفريق {BRAND_EN}\n\n"
        f"{_DISCLAIMER}\n"
    )
    action_button = ""
    if action_url:
        action_button = f"""
  <tr><td align="center" style="padding:24px 24px 8px;">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td align="center" bgcolor="{_GREEN}" style="border-radius:8px;">
        <a href="{escape(action_url, quote=True)}" style="display:inline-block;padding:13px 28px;border:1px solid {_GREEN};border-radius:8px;color:#ffffff;font-family:{_FONT};font-size:16px;font-weight:bold;line-height:1.4;text-decoration:none;">{escape(action_label)}</a>
      </td>
    </tr></table>
  </td></tr>"""
    html = f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>{escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f6f4;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">{escape(intro)} — {escape(title)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f6f4" style="width:100%;background:#f3f6f4;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e2e9e5;border-radius:12px;font-family:{_FONT};color:#20312b;direction:rtl;text-align:right;">
        <tr><td style="padding:22px 28px;background:{_GREEN};border-radius:11px 11px 0 0;">
          <div style="font-size:19px;font-weight:bold;line-height:1.5;color:#ffffff;">{escape(BRAND_AR)}</div>
          <div style="margin-top:3px;font-size:12px;line-height:1.5;color:#e3eee8;">خدمة إدارة حجوزات مستقلة</div>
        </td></tr>
        <tr><td align="center" style="padding:28px 28px 8px;font-size:25px;font-weight:bold;line-height:1.5;color:{_GREEN};">{escape(title)}</td></tr>
        <tr><td align="center" style="padding:0 28px 8px;font-size:15px;line-height:1.8;color:#35443e;">{escape(greeting)}</td></tr>
        <tr><td align="center" style="padding:0 28px 20px;font-size:15px;line-height:1.8;color:#52615a;">{escape(intro)}</td></tr>
        <tr><td align="center" style="padding:0 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:460px;">
            <tr><td align="center" dir="ltr" style="padding:17px 10px;background:#edf7ef;border:1px solid #cce5d1;border-radius:10px;color:{_GREEN};font-family:Consolas,'Courier New',monospace;font-size:36px;font-weight:bold;letter-spacing:10px;line-height:1.4;">{escape(code)}</td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:16px 28px 0;font-size:14px;line-height:1.8;color:#46564e;">
          ينتهي الرمز خلال <b>{minutes} دقائق</b>، ويُستخدم مرة واحدة فقط.
        </td></tr>
        <tr><td align="center" style="padding:4px 28px 0;font-size:13px;line-height:1.8;color:#65736c;">
          لا تشارك رمز التحقق أو رابط التحقق مع أي شخص.
        </td></tr>
        {action_button}
        <tr><td align="center" style="padding:16px 32px 0;font-size:13px;line-height:1.8;color:#58665f;">{escape(reason)}</td></tr>
        <tr><td align="center" style="padding:22px 28px 0;">
          <div style="width:100%;max-width:500px;border-top:1px solid {_GOLD};font-size:0;line-height:0;">&nbsp;</div>
        </td></tr>
        <tr><td align="center" style="padding:18px 28px 24px;font-size:13px;line-height:1.8;color:#46564e;">
          مع تحياتنا،<br><b style="color:{_GREEN};">فريق {escape(BRAND_EN)}</b>
        </td></tr>
        <tr><td align="center" bgcolor="#f0f3f1" style="padding:14px 20px;background:#f0f3f1;border-radius:0 0 11px 11px;font-size:11px;line-height:1.8;color:#65736c;">
          {escape(_DISCLAIMER)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""
    return subject, text, html


def session_otp_email(name: str, code: str, minutes: int, account_id: int | None = None) -> tuple[str, str, str]:
    action_url = None
    if account_id is not None:
        path = f"/accounts#account={account_id}&code={quote(code, safe='')}"
        action_url = _action_url(path)
    return _render(
        subject=f"[الروضة الشريفة] رمز التحقق لحساب نسك - {BRAND_EN}",
        recipient_name=name,
        intro="استخدم الرمز التالي لإكمال ربط الحساب بهذا التطبيق.",
        code=code,
        minutes=minutes,
        reason="تصلك هذه الرسالة لأنه طُلب رمز تحقق لربط حساب. إذا لم تطلب ذلك، فتجاهل الرسالة؛ لن يتغير شيء في حسابك.",
        action_url=action_url,
        action_label="متابعة التحقق",
    )


def reset_otp_email(name: str, email: str, code: str, minutes: int) -> tuple[str, str, str]:
    path = f"/forgot-password?email={quote(email, safe='')}#code={quote(code, safe='')}"
    return _render(
        subject=f"[الروضة الشريفة] إعادة تعيين كلمة المرور - {BRAND_EN}",
        recipient_name=name,
        intro="استخدم الرمز التالي لإعادة تعيين كلمة مرور حسابك في هذا التطبيق.",
        code=code,
        minutes=minutes,
        reason="تصلك هذه الرسالة لأنه طُلب إعادة تعيين كلمة المرور. إذا لم تطلب ذلك، فتجاهلها وستبقى كلمة مرورك كما هي.",
        action_url=_action_url(path),
        action_label="متابعة إعادة تعيين كلمة المرور",
    )


def booking_confirmation_email(
    *,
    name: str,
    reference: str,
    slot_date: str,
    period: str,
    visitors: int,
    has_qr: bool,
    is_demo: bool,
    download_url: str | None = None,
) -> tuple[str, str, str]:
    period_name = {
        "morning": "صباحًا",
        "afternoon": "ظهرًا",
        "evening": "مساءً",
    }.get(period, period)
    if is_demo:
        title = "تم إنشاء حجز تجريبي"
        notice = "هذا حجز تجريبي فقط، وليس تصريحًا صادرًا عن نسك ولا يتيح الدخول إلى الروضة الشريفة."
        subject = f"[{BRAND_AR}] تأكيد تجريبي - ليس تصريحًا رسميًا"
    else:
        title = "تم تسجيل الحجز بنجاح"
        notice = "احتفظ ببيانات الحجز، واتبع تعليمات الجهة التي أصدرت التصريح عند الزيارة."
        subject = f"[{BRAND_AR}] تأكيد الحجز"
    qr_text = (
        "رمز QR مرفق أدناه، ويمكن تنزيله من الزر أو من مرفقات البريد."
        if has_qr and download_url
        else "رمز QR مرفق أدناه." if has_qr
        else "لم يتوفر رمز QR في البريد؛ راجع صفحة التصاريح في التطبيق."
    )
    action_url = _action_url("/permits")
    action_text = f"\nعرض التصاريح:\n{action_url}\n" if action_url else ""
    download_text = f"\nتنزيل رمز QR:\n{download_url}\n" if download_url else ""
    text = (
        f"مرحبًا {name.strip() or 'عميلنا الكريم'}،\n\n"
        f"{title}\n\n"
        f"رقم الحجز: {reference}\n"
        f"تاريخ الزيارة: {slot_date}\n"
        f"الفترة: {period_name}\n"
        f"عدد الزوار: {visitors}\n"
        f"الموقع: الروضة الشريفة، المسجد النبوي، المدينة المنورة\n\n"
        f"{qr_text}\n\n"
        f"{notice}\n"
        f"{action_text}\n"
        f"{download_text}\n"
        f"{_DISCLAIMER}\n"
    )
    qr_markup = (
        '<img src="cid:permit-qr" width="190" height="190" alt="رمز QR للحجز" '
        'style="display:block;width:190px;height:190px;max-width:100%;margin:16px auto 0;border:0;">'
        if has_qr
        else ""
    )
    action_button = ""
    if action_url:
        action_button = f"""
        <tr><td align="center" style="padding:22px 24px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td bgcolor="{_GREEN}" style="border-radius:8px;">
              <a href="{escape(action_url, quote=True)}" style="display:inline-block;padding:13px 26px;border:1px solid {_GREEN};border-radius:8px;color:#ffffff;font-family:{_FONT};font-size:15px;font-weight:bold;text-decoration:none;">عرض التصاريح</a>
            </td>
          </tr></table>
        </td></tr>"""
    demo_notice = ""
    if is_demo:
        demo_notice = f"""
        <tr><td align="center" style="padding:16px 24px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:500px;">
            <tr><td align="center" style="padding:12px 16px;background:#fff3dc;border:1px solid #e8c77d;border-radius:8px;color:#684c12;font-size:13px;font-weight:bold;line-height:1.7;">{escape(notice)}</td></tr>
          </table>
        </td></tr>"""
    download_button = ""
    if download_url and has_qr:
        download_button = f"""
        <tr><td align="center" style="padding:0 24px 12px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td bgcolor="#ffffff" style="border:1px solid {_GREEN};border-radius:8px;">
              <a href="{escape(download_url, quote=True)}" style="display:inline-block;padding:12px 24px;border-radius:8px;color:{_GREEN};font-family:{_FONT};font-size:15px;font-weight:bold;text-decoration:none;">تنزيل رمز QR</a>
            </td>
          </tr></table>
        </td></tr>"""
    html = f"""<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>{escape(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f6f4;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">{escape(title)} — رقم الحجز {escape(reference)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f6f4" style="width:100%;background:#f3f6f4;">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e2e9e5;border-radius:12px;font-family:{_FONT};color:#20312b;direction:rtl;text-align:right;">
        <tr><td align="center" style="padding:24px 26px 8px;">
          <div style="width:54px;height:54px;margin:0 auto 12px;border-radius:50%;background:#e8f4eb;color:{_GREEN};font-size:32px;font-weight:bold;line-height:54px;text-align:center;">✓</div>
          <div style="font-size:25px;font-weight:bold;line-height:1.5;color:{_GREEN};">{escape(title)}</div>
          <div style="padding-top:8px;font-size:14px;line-height:1.8;color:#52615a;">مرحبًا {escape(name.strip() or 'عميلنا الكريم')}، تم تسجيل تفاصيل الحجز في {escape(BRAND_AR)}.</div>
        </td></tr>
        {demo_notice}
        <tr><td align="center" style="padding:18px 24px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:500px;border:1px solid #e1e9e4;border-radius:10px;">
            <tr><td align="center" style="padding:15px 12px 4px;font-size:13px;color:#52615a;">رقم الحجز</td></tr>
            <tr><td align="center" dir="ltr" style="padding:0 12px 14px;font-family:Consolas,'Courier New',monospace;font-size:27px;font-weight:bold;letter-spacing:2px;color:{_GREEN};">{escape(reference)}</td></tr>
            <tr><td align="center" style="padding:0 12px 10px;">{qr_markup}</td></tr>
            <tr><td align="center" style="padding:4px 16px 18px;font-size:12px;line-height:1.7;color:#52615a;">{escape(qr_text)}</td></tr>
            <tr><td style="padding:0 16px;"><div style="border-top:1px solid #e1e9e4;font-size:0;line-height:0;">&nbsp;</div></td></tr>
            <tr><td style="padding:14px 18px 18px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr><td style="padding:5px 0;font-size:13px;color:#65736c;">موعد الزيارة</td><td align="left" dir="ltr" style="padding:5px 0;font-size:13px;font-weight:bold;color:#20312b;">{escape(slot_date)} · {escape(period_name)}</td></tr>
                <tr><td style="padding:5px 0;font-size:13px;color:#65736c;">عدد الزوار</td><td align="left" style="padding:5px 0;font-size:13px;font-weight:bold;color:#20312b;">{visitors}</td></tr>
                <tr><td style="padding:5px 0;font-size:13px;color:#65736c;">الموقع</td><td align="left" style="padding:5px 0;font-size:13px;font-weight:bold;color:#20312b;">الروضة الشريفة، المدينة المنورة</td></tr>
              </table>
            </td></tr>
          </table>
        </td></tr>
        {download_button}
        {action_button}
        <tr><td align="center" style="padding:0 28px 20px;font-size:12px;line-height:1.8;color:#65736c;">{escape(notice)}</td></tr>
        <tr><td align="center" bgcolor="#f0f3f1" style="padding:14px 20px;background:#f0f3f1;border-radius:0 0 11px 11px;font-size:11px;line-height:1.8;color:#65736c;">{escape(_DISCLAIMER)}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""
    return subject, text, html
