from html import escape

BRAND_AR = "حجز الروضة"
BRAND_EN = "Booking Rawda"
BRAND = BRAND_AR
_FONT = "Tahoma,'Segoe UI',Arial,sans-serif"
_GREEN, _GOLD = "#0b4f3c", "#c9a24d"
_DISCLAIMER = "هذه رسالة آتية من خدمة إدارة حجوزات مستقلة، ولا ترتبط أو تُعتمد من قبل تطبيق نسك أو وزارة الحج والعمرة."


def _render(*, subject: str, intro: str, code: str, minutes: int, reason: str) -> tuple[str, str, str]:
    title = "تأكيد رمز التحقق"
    text = (
        f"{title}\n\n{intro}\n\n    {code}\n\n"
        f"هذا الرمز صالح لمدة {minutes} دقائق ويُستخدم مرة واحدة فقط.\n"
        "لا تشارك رمز التحقق مع أي شخص.\n\n"
        f"{reason}\n\n"
        f"مع تحياتي،\nفريق {BRAND_EN}\n\n{_DISCLAIMER}\n"
    )
    html = f"""<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f6f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f5;">
<tr><td align="center" style="padding:24px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;table-layout:fixed;background:#ffffff;border:1px solid #e3e8e6;border-radius:12px;font-family:{_FONT};color:#1b2a2f;direction:rtl;text-align:right;">
  <tr><td style="padding:0;font-size:0;line-height:0;"><img src="cid:banner" width="598" alt="{escape(BRAND_AR)} - {escape(BRAND_EN)}" style="display:block;width:100%;height:auto;border:0;border-radius:11px 11px 0 0;"></td></tr>
  <tr><td align="center" style="padding:2px 24px 4px;font-size:28px;font-weight:bold;color:{_GREEN};line-height:1.4;">{escape(title)}</td></tr>
  <tr><td align="center" style="padding:0 24px 18px;font-size:16px;color:#333333;line-height:1.7;">{escape(intro)}</td></tr>
  <tr><td align="center" style="padding:0 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;"><tr>
      <td align="center" style="background:#e3f4e6;border:1px solid #bfe3c6;border-radius:10px;padding:16px 8px;font-size:40px;font-weight:bold;letter-spacing:12px;color:{_GREEN};font-family:Arial,Helvetica,sans-serif;direction:ltr;">{escape(code)}</td>
    </tr></table>
  </td></tr>
  <tr><td align="center" style="padding:18px 24px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle" style="padding-left:10px;"><img src="cid:clock" width="26" height="26" alt="" style="display:block;border:0;"></td>
      <td valign="middle" style="font-size:15px;color:#333333;line-height:1.7;direction:rtl;">هذا الرمز صالح لمدة <b>{minutes} دقائق</b> ويُستخدم مرة واحدة فقط</td>
    </tr></table>
  </td></tr>
  <tr><td align="center" style="padding:0 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;"><tr>
      <td align="center" style="background:#fdf3d9;border:1px solid #f0e0b0;border-radius:10px;padding:10px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td valign="middle" style="padding-left:10px;"><img src="cid:lock" width="22" height="25" alt="" style="display:block;border:0;"></td>
          <td valign="middle" style="font-size:17px;font-weight:bold;color:{_GREEN};">لا تشارك رمز التحقق مع أي شخص</td>
        </tr></table>
      </td>
    </tr></table>
  </td></tr>
  <tr><td align="center" style="padding:14px 28px 0;"><div style="max-width:520px;margin:0 auto;font-size:12px;color:#6b7b78;line-height:1.7;">{escape(reason)}</div></td></tr>
  <tr><td align="center" style="padding:18px 24px 0;"><div style="width:220px;border-top:1px solid {_GOLD};font-size:0;line-height:0;">&nbsp;</div></td></tr>
  <tr><td align="center" style="padding:12px 24px 22px;font-size:14px;color:#333333;line-height:1.7;">مع تحياتي،<br><b style="color:{_GREEN};">فريق {escape(BRAND_EN)}</b></td></tr>
  <tr><td align="center" style="background:#f0f2f1;border-radius:0 0 11px 11px;padding:12px 18px;font-size:11px;color:#6b7b78;line-height:1.7;">&#9432;&nbsp; {escape(_DISCLAIMER)}</td></tr>
</table>
</td></tr></table></body></html>"""
    return subject, text, html


def session_otp_email(name: str, code: str, minutes: int, account_id: int | None = None) -> tuple[str, str, str]:
    return _render(
        subject=f"رمز التحقق الخاص بك - {BRAND_EN}",
        intro="استخدم الرمز التالي لإكمال تفعيل حساب نسك",
        code=code, minutes=minutes,
        reason="تصلك هذه الرسالة لأنه طُلب رمز تحقق لربط حساب نسك بحسابك. إذا لم تكن أنت، فتجاهلها ولن يتغير شيء.",
    )


def reset_otp_email(name: str, email: str, code: str, minutes: int) -> tuple[str, str, str]:
    return _render(
        subject=f"رمز إعادة تعيين كلمة المرور - {BRAND_EN}",
        intro="استخدم الرمز التالي لإعادة تعيين كلمة المرور",
        code=code, minutes=minutes,
        reason="تصلك هذه الرسالة لأنه طُلب رمز تحقق لإعادة تعيين كلمة مرور حسابك. إذا لم تطلب ذلك، فتجاهلها وستبقى كلمة مرورك كما هي.",
    )
