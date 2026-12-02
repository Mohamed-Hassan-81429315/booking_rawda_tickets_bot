"use client";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorText } from "@/components/error-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccounts, useCreateAccount, useDeleteAccount, useStartLogin, useVerifyLogin } from "@/hooks/use-api";
import type { Account } from "@/lib/types";

const STATUS = { active: ["good", "الجلسة فعّالة"], pending: ["warn", "بانتظار التحقق"], expired: ["bad", "انتهت الجلسة"] } as const;

function AccountRow({ acc, prefillCode }: { acc: Account; prefillCode?: string }) {
  const start = useStartLogin();
  const verify = useVerifyLogin();
  const del = useDeleteAccount();
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [logOnly, setLogOnly] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (prefillCode) {
      setSent(true);
      setOtp(prefillCode);
    }
  }, [prefillCode]);
  const [tone, label] = STATUS[acc.status];

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold">{acc.label}</p>
            <p dir="ltr" className="text-start text-sm text-muted-foreground">{acc.identifier}</p>
          </div>
          <Badge tone={tone}>{label}</Badge>
        </div>
        {sent ? (
          <>
          {logOnly ? (
            <p role="alert" className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
              لم يُرسل بريد لأن إعدادات SMTP غير مكتملة في backend/.env. الرمز مطبوع في نافذة الخادم (uvicorn) لأغراض التطوير فقط.
            </p>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">أُرسل رمز التحقق إلى بريد صاحب الحساب. ينتهي خلال 5 دقائق ويُستخدم مرة واحدة.</p>
          )}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); verify.mutate({ id: acc.id, otp }, { onSuccess: () => { setSent(false); setOtp(""); } }); }}>
            <Input dir="ltr" inputMode="numeric" placeholder="رمز التحقق" aria-label="رمز التحقق" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} required minLength={4} maxLength={10} />
            <Button disabled={verify.isPending}>تأكيد</Button>
          </form>
          </>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={start.isPending} onClick={() => start.mutate(acc.id, { onSuccess: (d) => { setLogOnly(d.delivery === "log"); setSent(true); } })}>
              {acc.status === "active" ? "تجديد الجلسة" : "إرسال رمز التحقق"}
            </Button>
            <Button variant="ghost" size="sm" disabled={del.isPending} onClick={() => setConfirmDelete(true)}>حذف</Button>
          </div>
        )}
        <ErrorText error={start.error ?? verify.error ?? del.error} />
        <ConfirmDialog
          open={confirmDelete}
          title={`حذف الحساب «${acc.label}»؟`}
          description="سيُحذف الحساب مع كل المراقبات والتصاريح المرتبطة به. لا يمكن التراجع عن ذلك."
          confirmLabel="حذف الحساب"
          busy={del.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => del.mutate(acc.id, { onSettled: () => setConfirmDelete(false) })}
        />
      </CardContent>
    </Card>
  );
}

export default function AccountsPage() {
  const { data = [], isLoading } = useAccounts();
  const create = useCreateAccount();
  const [prefill, setPrefill] = useState<{ account: number; code: string } | null>(null);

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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">حسابات نسك</h1>
      <p className="max-w-prose text-sm text-muted-foreground">
        نحفظ معرّف الحساب وجلسة مشفّرة فقط. يصل رمز التحقق إلى بريد صاحب الحساب ويُدخله بنفسه؛ لا نخزّنه ولا نتجاوزه.
      </p>
      <Card>
        <CardHeader><CardTitle>إضافة حساب</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); create.mutate({ label, identifier }, { onSuccess: () => { setLabel(""); setIdentifier(""); } }); }}>
            <div className="space-y-1.5"><Label htmlFor="label">اسم الحساب</Label><Input id="label" required maxLength={100} value={label} onChange={(e) => setLabel(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="ident">البريد أو رقم الجوال في نسك</Label><Input id="ident" dir="ltr" required minLength={3} value={identifier} onChange={(e) => setIdentifier(e.target.value)} /></div>
            <Button disabled={create.isPending}>إضافة</Button>
          </form>
          <div className="mt-2"><ErrorText error={create.error} /></div>
        </CardContent>
      </Card>
      {isLoading ? <p className="text-muted-foreground">جارٍ التحميل…</p> : data.length === 0 ? <p className="text-muted-foreground">لا توجد حسابات بعد. أضف حسابك الأول أعلاه.</p> : (
        <div className="grid gap-3 sm:grid-cols-2">{data.map((a) => <AccountRow key={a.id} acc={a} prefillCode={prefill?.account === a.id ? prefill.code : undefined} />)}</div>
      )}
    </div>
  );
}
