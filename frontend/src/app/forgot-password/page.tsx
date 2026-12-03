"use client";
import { Check, MailCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CopyCodeButton } from "@/components/copy-code-button";
import { ErrorText } from "@/components/error-text";
import { GenerateButton, GeneratedNote } from "@/components/password-generator";
import { PasswordInput } from "@/components/password-input";
import { PasswordMeter } from "@/components/password-meter";
import { SubmitButton } from "@/components/submit-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { EMAIL_RE, strengthScore } from "@/lib/password";
import { cn } from "@/lib/utils";
import { useLocale } from "@/lib/locale";

const RESEND_SECONDS = 60;

export default function ForgotPasswordPage() {
  const { t } = useLocale();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [generated, setGenerated] = useState("");

  // The button in the email opens /forgot-password?email=…#code=123456: skip straight to the code step.
  // The code travels in the URL fragment (never sent to a server) and is removed from the address bar right away.
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("email");
    const c = new URLSearchParams(window.location.hash.slice(1)).get("code");
    if (e && EMAIL_RE.test(e)) {
      setEmail(e);
      if (c && /^\d{6}$/.test(c)) {
        setOtp(c);
        setStep(1);
      }
    }
    if (e || c) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  function applyGenerated(p: string) {
    setPassword(p);
    setConfirm(p);
    setGenerated(p);
    setShowPass(true);
    setShowConfirm(true);
  }

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const emailOk = EMAIL_RE.test(email);
  const match = confirm !== "" && confirm === password;
  const canReset = otp.length === 6 && password.length >= 8 && strengthScore(password) >= 2 && match;

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setTouched(true);
    if (!emailOk) return;
    setBusy(true);
    setError(null);
    try {
      await api("/auth/forgot-password", "POST", { email });
      setCooldown(RESEND_SECONDS);
      setStep(1);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    if (!canReset) return;
    setBusy(true);
    setError(null);
    try {
      await api("/auth/reset-password", "POST", { email, otp, new_password: password });
      setStep(2);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen">
      <div className="relative px-5 pb-24 pt-8 text-white" style={{ background: "hsl(var(--brand))" }}>
        <ThemeToggle className="absolute end-4 top-4 text-white hover:bg-white/10" />
        <LocaleSwitcher className="absolute start-4 top-4 border-white/30 text-white" />
        <div className="mx-auto max-w-md">
          <p className="text-sm text-white/70">{t("الروضة الشريفة")}</p>
          <h1 className="text-3xl font-bold">{t("استعادة كلمة المرور")}</h1>
        </div>
      </div>

      <div className="mx-auto -mt-16 w-full max-w-md px-5 pb-10">
        <div className="animate-fade-up rounded-lg border border-border bg-card p-6 shadow-sm">
          {step === 0 && (
            <form key="f0" onSubmit={sendCode} noValidate className="animate-slide-in space-y-5">
              <p className="text-sm text-muted-foreground">{t("اكتب بريدك الإلكتروني وسنرسل إليه رمز تحقق من 6 أرقام.")}</p>
              <div className="space-y-1.5">
                <Label htmlFor="f-email">{t("البريد الإلكتروني")}</Label>
                <Input id="f-email" type="email" dir="ltr" className="text-start" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={touched && !emailOk} />
                {touched && !emailOk && <p className="text-xs text-destructive">{t("اكتب بريدًا صحيحًا، مثل name@example.com")}</p>}
              </div>
              <ErrorText error={error} />
              <SubmitButton busy={busy} className="w-full">{busy ? t("جارٍ الإرسال…") : t("إرسال رمز التحقق")}</SubmitButton>
            </form>
          )}

          {step === 1 && (
            <form key="f1" onSubmit={reset} noValidate className="animate-slide-in space-y-5">
              <div className="flex items-start gap-3 rounded-md bg-muted p-3 text-sm">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <p className="text-muted-foreground">{t("إن كان")} <span dir="ltr" className="font-medium text-foreground">{email}</span> {t("مسجلًا لدينا فقد أرسلنا إليه الرمز. صالح لمدة 10 دقائق.")}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-otp">{t("رمز التحقق")}</Label>
                <div className="flex flex-wrap items-start gap-2">
                  <Input id="f-otp" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="------"
                    className="min-w-[150px] flex-1 text-center font-mono text-xl tracking-[0.5em]" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
                  <CopyCodeButton code={otp} />
                </div>
                <button type="button" disabled={cooldown > 0 || busy} onClick={() => sendCode()}
                  className={cn("text-xs underline-offset-4", cooldown > 0 ? "text-muted-foreground" : "text-primary hover:underline")}>
                  {cooldown > 0 ? `${t("إعادة الإرسال بعد")} ${cooldown} ${t("ثانية")}` : t("لم يصلك الرمز؟ أعد الإرسال")}
                </button>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="f-pass">{t("كلمة المرور الجديدة")}</Label>
                  <GenerateButton onGenerate={applyGenerated} />
                </div>
                <PasswordInput id="f-pass" autoComplete="new-password" maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} visible={showPass} onVisibleChange={setShowPass} />
                {generated && password === generated && <GeneratedNote value={generated} />}
                <PasswordMeter password={password} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-confirm">{t("تأكيد كلمة المرور")}</Label>
                <PasswordInput id="f-confirm" autoComplete="new-password" maxLength={72} value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={confirm !== "" && !match} visible={showConfirm} onVisibleChange={setShowConfirm} />
                {confirm !== "" && <p className={cn("text-xs", match ? "text-primary" : "text-destructive")}>{match ? t("كلمتا المرور متطابقتان") : t("كلمتا المرور غير متطابقتين")}</p>}
              </div>
              <ErrorText error={error} />
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => { setStep(0); setError(null); }}>{t("رجوع")}</Button>
                <SubmitButton busy={busy} disabled={!canReset} className="flex-1">{busy ? t("جارٍ التحديث…") : t("تحديث كلمة المرور")}</SubmitButton>
              </div>
            </form>
          )}

          {step === 2 && (
            <div className="animate-slide-in space-y-5 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="h-6 w-6" aria-hidden /></div>
              <h2 className="text-xl font-semibold">{t("تم تحديث كلمة المرور")}</h2>
              <p className="text-sm text-muted-foreground">{t("يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.")}</p>
              <Button asChild className="w-full"><Link href="/login">{t("الذهاب إلى تسجيل الدخول")}</Link></Button>
            </div>
          )}
        </div>
        {step !== 2 && (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("تذكرت كلمة المرور؟")} <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">{t("سجّل الدخول")}</Link>
          </p>
        )}
      </div>
    </main>
  );
}
