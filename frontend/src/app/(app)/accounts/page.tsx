"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorText } from "@/components/error-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccounts, useCreateAccount, useDeleteAccount, useStartLogin, useVerifyLogin } from "@/hooks/use-api";
import type { Account } from "@/lib/types";
import { useLocale } from "@/lib/locale";

const STATUS = { active: ["good", "الجلسة فعّالة"], pending: ["warn", "بانتظار التحقق"], expired: ["bad", "انتهت الجلسة"] } as const;
const OTP_RESEND_SECONDS = 60;
const normalizeAccountLabel = (label: string) => label.trim().replace(/\s+/g, " ").toLowerCase();

function AccountRow({ acc, prefillCode }: { acc: Account; prefillCode?: string }) {
  const { t } = useLocale();
  const start = useStartLogin();
  const verify = useVerifyLogin();
  const del = useDeleteAccount();
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (prefillCode) {
      setSent(true);
      setOtp(prefillCode);
    }
  }, [prefillCode]);
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((current) => current - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  function requestCode() {
    start.mutate(acc.id, {
      onSuccess: () => {
        setSent(true);
        setOtp("");
        setResendCooldown(OTP_RESEND_SECONDS);
      },
    });
  }

  const [tone, statusLabel] = STATUS[acc.status];

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold">{acc.label}</p>
            <p dir="ltr" className="text-start text-sm text-muted-foreground">{acc.identifier}</p>
          </div>
          <Badge tone={tone}>{t(statusLabel)}</Badge>
        </div>
        {sent ? (
          <>
          <p role="status" className="text-sm text-muted-foreground">{t("أُرسل رمز التحقق إلى بريد صاحب الحساب. ينتهي خلال 5 دقائق ويُستخدم مرة واحدة.")}</p>
          <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => {
            e.preventDefault();
            verify.mutate({ id: acc.id, otp }, {
              onSuccess: () => {
                setSent(false);
                setOtp("");
                setResendCooldown(0);
              },
            });
          }}>
            <Input className="min-w-[150px] flex-1" dir="ltr" inputMode="numeric" autoComplete="one-time-code" placeholder={t("رمز التحقق")} aria-label={t("رمز التحقق")} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} disabled={start.isPending || verify.isPending} required minLength={4} maxLength={10} />
            <Button type="submit" disabled={verify.isPending || start.isPending}>{t("تأكيد")}</Button>
            <Button type="button" variant="outline" size="sm" disabled={start.isPending || verify.isPending || resendCooldown > 0} onClick={requestCode}>
              {start.isPending
                ? t("جارٍ الإرسال…")
                : resendCooldown > 0
                  ? `${t("إعادة الإرسال بعد")} ${resendCooldown} ${t("ثانية")}`
                  : t("إعادة إرسال الرمز")}
            </Button>
          </form>
          </>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={start.isPending} onClick={requestCode}>
              {start.isPending ? t("جارٍ الإرسال…") : acc.status === "active" ? t("تجديد الجلسة") : t("إرسال رمز التحقق")}
            </Button>
            <Button variant="ghost" size="sm" disabled={del.isPending} onClick={() => setConfirmDelete(true)}>{t("حذف")}</Button>
          </div>
        )}
        <ErrorText error={start.error ?? verify.error ?? del.error} />
        <ConfirmDialog
          open={confirmDelete}
          title={`${t("حذف الحساب")} «${acc.label}»؟`}
          description={t("سيُحذف الحساب مع كل المراقبات والتصاريح المرتبطة به. لا يمكن التراجع عن ذلك.")}
          confirmLabel={t("حذف الحساب")}
          busy={del.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => del.mutate(acc.id, { onSettled: () => setConfirmDelete(false) })}
        />
      </CardContent>
    </Card>
  );
}

export default function AccountsPage() {
  const { t } = useLocale();
  const { data = [], isLoading } = useAccounts();
  const create = useCreateAccount();
  const [prefill, setPrefill] = useState<{ account: number; code: string } | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  // The button in the verification email opens /accounts#account=ID&code=123456.
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1));
    const account = Number(h.get("account"));
    const code = h.get("code") ?? "";
    if (account && /^\d{6}$/.test(code)) setPrefill({ account, code });
    if (h.has("code")) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const [label, setLabel] = useState("");
  const [identifier, setIdentifier] = useState("");

  const submitAccount = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedLabel = normalizeAccountLabel(label);
    const normalizedIdentifier = identifier.trim().toLowerCase();
    const hasDuplicateLabel = data.some((account) => normalizeAccountLabel(account.label) === normalizedLabel);
    const hasDuplicateIdentifier = data.some((account) => account.identifier.trim().toLowerCase() === normalizedIdentifier);

    if (hasDuplicateLabel || hasDuplicateIdentifier) {
      setDuplicateError(
        hasDuplicateLabel && hasDuplicateIdentifier
          ? t("هذا الحساب موجود بالفعل بهذا الاسم والبريد. استخدم اسمًا أو بريدًا إلكترونيًا مختلفًا.")
          : hasDuplicateLabel
            ? t("هذا الحساب موجود بالفعل بهذا الاسم. استخدم اسمًا مختلفًا.")
            : t("هذا البريد الإلكتروني مستخدم بالفعل. استخدم بريدًا إلكترونيًا مختلفًا."),
      );
      return;
    }

    setDuplicateError(null);
    create.mutate({ label: label.trim(), identifier: identifier.trim() }, {
      onSuccess: () => { setLabel(""); setIdentifier(""); },
    });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("حسابات نسك")}</h1>
      <p className="max-w-prose text-sm text-muted-foreground">
        {t("نحفظ معرّف الحساب وجلسة مشفّرة فقط. يصل رمز التحقق إلى بريد صاحب الحساب ويُدخله بنفسه؛ لا نخزّنه ولا نتجاوزه.")}
      </p>
      <Card>
        <CardHeader><CardTitle>{t("إضافة حساب")}</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={submitAccount}>
            <div className="space-y-1.5"><Label htmlFor="label">{t("اسم الحساب")}</Label><Input id="label" required maxLength={100} value={label} onChange={(e) => { setLabel(e.target.value); setDuplicateError(null); }} /></div>
            <div className="space-y-1.5"><Label htmlFor="ident">{t("البريد الإلكتروني في نسك")}</Label><Input id="ident" type="email" dir="ltr" autoComplete="email" inputMode="email" required maxLength={255} value={identifier} onChange={(e) => { setIdentifier(e.target.value); setDuplicateError(null); }} /></div>
            <Button disabled={create.isPending}>{t("إضافة")}</Button>
          </form>
          <div className="mt-2"><ErrorText error={duplicateError ?? create.error} /></div>
        </CardContent>
      </Card>
      {isLoading ? <p className="text-muted-foreground">{t("جارٍ التحميل…")}</p> : data.length === 0 ? <p className="text-muted-foreground">{t("لا توجد حسابات بعد. أضف حسابك الأول أعلاه.")}</p> : (
        <div className="grid gap-3 sm:grid-cols-2">{data.map((a) => <AccountRow key={a.id} acc={a} prefillCode={prefill?.account === a.id ? prefill.code : undefined} />)}</div>
      )}
    </div>
  );
}
