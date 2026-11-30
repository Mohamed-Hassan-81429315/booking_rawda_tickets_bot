from html import escape
from urllib.parse import quote

from app.core.config import get_settings

BRAND = "الروضة الشريفة"
_FONT = "Tahoma,'Segoe UI',Arial,sans-serif"


def _render(*, subject: str, name: str, heading: str, intro: str, code: str, minutes: int,
            button_label: str, button_url: str, reason: str) -> tuple[str, str, str]:
    text = (
        f"{heading.replace('{name}', name)}\n\n{intro}\n\n    {code}\n\n"
        f"هذا الرمز صالح لمدة {minutes} دقائق ويُستخدم مرة واحدة فقط.\n"
        "لا تشارك هذا الرمز مع أي شخص: لن نطلبه منك أبدًا عبر الهاتف أو البريد.\n\n"
        f"{button_label}: {button_url}\n\n"
        f"شكرًا،\nفريق {BRAND}\n\n{reason}\n"
    )
    html = f"""<!doctype html>
<html lang="ar" dir="rtl"><body style="margin:0;padding:0;background:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;font-family:{_FONT};color:#1b2a2f;direction:rtl;text-align:right;">
    <tr><td align="center" style="padding-bottom:20px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="background:#0f4c45;color:#ffffff;width:34px;height:34px;border-radius:8px;text-align:center;font-size:20px;font-weight:bold;line-height:34px;">ر</td>
        <td style="padding-right:10px;font-size:18px;font-weight:bold;">{escape(BRAND)}</td>
      </tr></table>
    </td></tr>
    <tr><td align="center" style="font-size:22px;line-height:1.5;padding-bottom:20px;">{heading_html(heading, name)}</td></tr>
    <tr><td style="border:1px solid #d6dcd9;border-radius:6px;padding:20px 22px;font-size:14px;line-height:1.7;">
      <p style="margin:0 0 14px;">{escape(intro)}</p>
      <p style="margin:0 0 18px;text-align:center;font-size:34px;font-weight:bold;letter-spacing:10px;font-family:'Courier New',monospace;direction:ltr;">{escape(code)}</p>
      <p style="margin:0 0 20px;text-align:center;"><a href="{escape(button_url)}" style="display:inline-block;background:#0f4c45;color:#ffffff;text-decoration:none;font-weight:bold;font-size:13px;padding:11px 22px;border-radius:20px;">{escape(button_label)}</a></p>
      <p style="margin:0 0 12px;">هذا الرمز صالح لمدة <b>{minutes} دقائق</b> ويُستخدم مرة واحدة فقط.</p>
      <p style="margin:0 0 12px;"><b>لا تشارك هذا الرمز مع أي شخص:</b> لن نطلبه منك أبدًا عبر الهاتف أو البريد.</p>
      <p style="margin:0;">شكرًا،<br>فريق {escape(BRAND)}</p>
    </td></tr>
    <tr><td style="padding:18px 4px 0;font-size:11px;line-height:1.7;color:#6b7b78;">{escape(reason)}</td></tr>
    <tr><td style="padding:14px 0 0;"><hr style="border:none;border-top:1px solid #d6dcd9;margin:0;"></td></tr>
    <tr><td align="center" style="padding-top:14px;font-size:11px;color:#9aa6a3;">{escape(BRAND)} · رسالة آلية، يرجى عدم الرد.</td></tr>
  </table>
</td></tr></table></body></html>"""
    return subject, text, html


def heading_html(heading: str, name: str) -> str:
    """Heading with the person's name in bold; heading contains the {name} placeholder."""
    return escape(heading).replace("{name}", f"<b>{escape(name)}</b>")


def session_otp_email(name: str, code: str, minutes: int, account_id: int | None = None) -> tuple[str, str, str]:
    base = get_settings().frontend_url.rstrip("/")
    heading = "تحقق من هويتك يا {name}"
    return _render(
        subject=f"[{BRAND}] رمز التحقق لتفعيل حساب نسك",
        name=name, heading=heading,
        intro="هذا هو رمز التحقق الخاص بتفعيل حساب نسك:",
        code=code, minutes=minutes, button_label="إكمال التفعيل",
        button_url=f"{base}/accounts#account={account_id}&code={code}" if account_id else f"{base}/accounts",
        reason="تصلك هذه الرسالة لأنه طُلب رمز تحقق لربط حساب نسك بحسابك. إذا لم تكن أنت، فتجاهلها ولن يتغير شيء.",
    )


def reset_otp_email(name: str, email: str, code: str, minutes: int) -> tuple[str, str, str]:
    base = get_settings().frontend_url.rstrip("/")
    return _render(
        subject=f"[{BRAND}] رمز التحقق لإعادة تعيين كلمة المرور",
        name=name, heading="تحقق من هويتك يا {name}",
        intro="هذا هو رمز التحقق الخاص بإعادة تعيين كلمة المرور:",
        code=code, minutes=minutes, button_label="إعادة تعيين كلمة المرور",
        button_url=f"{base}/forgot-password?email={quote(email)}#code={code}",
        reason="تصلك هذه الرسالة لأنه طُلب رمز تحقق لإعادة تعيين كلمة مرور حسابك. إذا لم تطلب ذلك، فتجاهلها وستبقى كلمة مرورك كما هي.",
    )
