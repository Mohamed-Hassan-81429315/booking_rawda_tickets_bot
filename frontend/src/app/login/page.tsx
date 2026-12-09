"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FileCheck2 } from "lucide-react";
import { BrandPanel } from "@/components/brand-panel";
import { ErrorText } from "@/components/error-text";
import { SiteHeader } from "@/components/landing/site-header";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRedirectIfAuthed } from "@/hooks/use-auth-redirect";
import { api } from "@/lib/api";
import { EMAIL_RE } from "@/lib/password";
import { CREDENTIALS_EMAIL_STORAGE_KEY, CREDENTIALS_PENDING_STORAGE_KEY } from "@/lib/credentials";
import { useAuth } from "@/store/auth";
import { translateCredentials, useLocale } from "@/lib/locale";

export default function LoginPage() {
  useRedirectIfAuthed();
  const { t, locale } = useLocale();
  const router = useRouter();
  const setToken = useAuth((s) => s.setToken);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    const savedEmail = window.sessionStorage.getItem(CREDENTIALS_EMAIL_STORAGE_KEY);
    if (savedEmail !== null) setEmail(savedEmail);
  }, []);

  const emailBad = touched && email !== "" && !EMAIL_RE.test(email);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) { setTouched(true); setShake(true); return; }
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ access_token: string }>("/auth/login", "POST", { email, password });
      setToken(r.access_token);
      const pending = window.sessionStorage.getItem(CREDENTIALS_PENDING_STORAGE_KEY);
      if (pending) {
        window.sessionStorage.removeItem(CREDENTIALS_PENDING_STORAGE_KEY);
        try { await api("/auth/verify-credentials", "POST", JSON.parse(pending)); } catch {}
      }
      router.replace("/dashboard");
    } catch (err) {
      setError(err);
      setShake(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <SiteHeader />
    <main className="grid min-h-[calc(100vh-4.5rem)] lg:grid-cols-2">
      <BrandPanel title={t("مواعيد الروضة الشريفة، في مكان واحد.")} text={t("تابع المواعيد المتاحة لحظة بلحظة، واحجز، واحتفظ برمز QR لتصريحك.")} />
      <section className="relative flex items-center justify-center px-5 py-10">
        <div className="animate-fade-up w-full max-w-sm">
          <h1 className="mb-1 text-3xl font-bold">{t("أهلًا بعودتك")}</h1>
          <p className="mb-8 text-muted-foreground">{t("سجّل الدخول لمتابعة مراقباتك وتصاريحك.")}</p>
          <form onSubmit={submit} noValidate onAnimationEnd={() => setShake(false)} className={`space-y-5 ${shake ? "animate-shake" : ""}`}>
            <div className="space-y-1.5">
              <Label htmlFor="email">{t("البريد الإلكتروني")}</Label>
              <Input id="email" type="email" dir="ltr" className="text-start" autoComplete="email" required value={email}
                aria-invalid={emailBad} aria-describedby={emailBad ? "email-err" : undefined}
                onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} />
              {emailBad && <p id="email-err" className="text-xs text-destructive">{t("اكتب بريدًا صحيحًا، مثل name@example.com")}</p>}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t("كلمة المرور")}</Label>
                <Link href="/forgot-password" className="text-xs font-medium text-primary underline-offset-4 hover:underline">{t("نسيت كلمة المرور؟")}</Link>
              </div>
              <PasswordInput id="password" autoComplete="current-password" required minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <ErrorText error={error} />
            <SubmitButton busy={busy} className="w-full">{busy ? t("جارٍ الدخول…") : t("تسجيل الدخول")}</SubmitButton>
            <Button asChild variant="outline" className="w-full">
              <Link
                href={`/${locale}/login/credentials`}
                onClick={() => window.sessionStorage.setItem(CREDENTIALS_EMAIL_STORAGE_KEY, email)}
              >
                <FileCheck2 className="h-4 w-4" aria-hidden />
                {translateCredentials(locale, "تسجيل الدخول بالبيانات") ?? t("تسجيل الدخول بالبيانات")}
              </Link>
            </Button>
          </form>
          <p className="mt-6 text-sm text-muted-foreground">
            {t("ليس لديك حساب؟")}{" "}
            <Link href="/register" className="font-medium text-primary underline-offset-4 hover:underline">{t("أنشئ حسابًا")}</Link>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            <Link href="/about" className="font-medium text-primary underline-offset-4 hover:underline">{t("تعرّف على المنصة")}</Link>
          </p>
        </div>
      </section>
    </main>
    </>
  );
}
