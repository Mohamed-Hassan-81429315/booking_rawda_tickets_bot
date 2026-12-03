"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorText } from "@/components/error-text";
import { PasswordInput } from "@/components/password-input";
import { GenerateButton, GeneratedNote } from "@/components/password-generator";
import { PasswordMeter } from "@/components/password-meter";
import { SubmitButton } from "@/components/submit-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRedirectIfAuthed } from "@/hooks/use-auth-redirect";
import { api } from "@/lib/api";
import { EMAIL_RE, strengthScore } from "@/lib/password";
import { cn } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import { useLocale } from "@/lib/locale";

export default function RegisterPage() {
  useRedirectIfAuthed();
  const { t } = useLocale();
  const router = useRouter();
  const setToken = useAuth((s) => s.setToken);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agree, setAgree] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [generated, setGenerated] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const nameOk = name.trim().length >= 2;
  const emailOk = EMAIL_RE.test(email);
  const score = strengthScore(password);
  const match = confirm !== "" && confirm === password;
  const canSubmit = password.length >= 8 && score >= 2 && match && agree;

  function next(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (nameOk && emailOk) { setTouched(false); setStep(1); }
  }

  function applyGenerated(p: string) {
    setPassword(p);
    setConfirm(p);
    setGenerated(p);
    setShowPass(true);
    setShowConfirm(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ access_token: string }>("/auth/register", "POST", { email, password, full_name: name.trim() });
      setToken(r.access_token);
      router.replace("/dashboard");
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
          <h1 className="text-3xl font-bold">{t("أنشئ حسابك")}</h1>
        </div>
      </div>

      <div className="mx-auto -mt-16 w-full max-w-md px-5 pb-10">
        <div className="animate-fade-up rounded-lg border border-border bg-card p-6 shadow-sm">
          <ol className="mb-6 flex items-center" aria-label={t("خطوات التسجيل")}>
            {[t("بياناتك"), t("كلمة المرور")].map((label, i) => (
              <li key={label} className={cn("flex items-center", i === 0 && "flex-1")} aria-current={i === step ? "step" : undefined}>
                <span className={cn("grid h-7 w-7 place-items-center rounded-full text-xs font-semibold transition-colors", i <= step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  {i < step ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className={cn("ms-2 text-sm", i === step ? "font-medium" : "text-muted-foreground")}>{label}</span>
                {i === 0 && <span className="mx-3 h-px flex-1 bg-border"><span className={cn("block h-px bg-primary transition-all duration-500", step > 0 ? "w-full" : "w-0")} /></span>}
              </li>
            ))}
          </ol>

          {step === 0 ? (
            <form key="s0" onSubmit={next} noValidate className="animate-slide-in space-y-5" style={{ ["--slide-from" as string]: "24px" }}>
              <div className="space-y-1.5">
                <Label htmlFor="name">{t("الاسم الكامل")}</Label>
                <Input id="name" autoComplete="name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} aria-invalid={touched && !nameOk} />
                {touched && !nameOk && <p className="text-xs text-destructive">{t("اكتب اسمك (حرفان على الأقل)")}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="r-email">{t("البريد الإلكتروني")}</Label>
                <Input id="r-email" type="email" dir="ltr" className="text-start" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={touched && !emailOk} />
                {touched && !emailOk && <p className="text-xs text-destructive">{t("اكتب بريدًا صحيحًا، مثل name@example.com")}</p>}
              </div>
              <Button className="w-full">{t("التالي")}</Button>
            </form>
          ) : (
            <form key="s1" onSubmit={submit} noValidate className="animate-slide-in space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="r-pass">{t("كلمة المرور")}</Label>
                  <GenerateButton onGenerate={applyGenerated} />
                </div>
                <PasswordInput id="r-pass" autoComplete="new-password" maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} visible={showPass} onVisibleChange={setShowPass} />
                {generated && password === generated && <GeneratedNote value={generated} />}
                <PasswordMeter password={password} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="r-confirm">{t("تأكيد كلمة المرور")}</Label>
                <PasswordInput id="r-confirm" autoComplete="new-password" maxLength={72} value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={confirm !== "" && !match} visible={showConfirm} onVisibleChange={setShowConfirm} />
                {confirm !== "" && <p className={cn("text-xs", match ? "text-primary" : "text-destructive")}>{match ? t("كلمتا المرور متطابقتان") : t("كلمتا المرور غير متطابقتين")}</p>}
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span className="text-muted-foreground">{t("أوافق على استخدام بياناتي لتشغيل الحساب فقط، وأن رمز التحقق من نسك يدخله صاحب الحساب بنفسه.")}</span>
              </label>
              <ErrorText error={error} />
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep(0)}>{t("رجوع")}</Button>
                <SubmitButton busy={busy} disabled={!canSubmit} className="flex-1">{busy ? t("جارٍ الإنشاء…") : t("إنشاء الحساب")}</SubmitButton>
              </div>
            </form>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t("لديك حساب؟")} <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">{t("سجّل الدخول")}</Link>
          {" · "}
          <Link href="/about" className="font-medium text-primary underline-offset-4 hover:underline">{t("تعرّف على المنصة")}</Link>
        </p>
      </div>
    </main>
  );
}
