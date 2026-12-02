"use client";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorText } from "@/components/error-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccounts, useCheckWatch, useCreateWatch, useDeleteWatch, useUpdateWatch, useWatches } from "@/hooks/use-api";
import { PERIOD_AR, todayISO } from "@/lib/utils";

export default function WatchesPage() {
  const { data: accounts = [] } = useAccounts();
  const { data: watches = [] } = useWatches();
  const create = useCreateWatch();
  const update = useUpdateWatch();
  const del = useDeleteWatch();
  const check = useCheckWatch();
  const [result, setResult] = useState<{ id: number; booked: boolean } | null>(null);
  const [f, setF] = useState({ account_id: 0, date_from: todayISO(1), date_to: todayISO(14), period: "any", visitors: 1, auto_book: false });
  const [toDelete, setToDelete] = useState<number | null>(null);
  const [autoTarget, setAutoTarget] = useState<number | null>(null);
  const accountId = f.account_id || accounts.find((a) => a.status === "active")?.id || 0;
  const label = (id: number) => accounts.find((a) => a.id === id)?.label ?? "—";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">مراقبة المواعيد</h1>
      <Card>
        <CardHeader><CardTitle>مراقبة جديدة</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); create.mutate({ ...f, account_id: accountId }); }}>
            <div className="space-y-1.5"><Label htmlFor="w-acc">الحساب</Label>
              <Select id="w-acc" required value={accountId} onChange={(e) => setF({ ...f, account_id: Number(e.target.value) })}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select></div>
            <div className="space-y-1.5"><Label htmlFor="w-from">من</Label><Input id="w-from" type="date" required value={f.date_from} onChange={(e) => setF({ ...f, date_from: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="w-to">إلى</Label><Input id="w-to" type="date" required value={f.date_to} onChange={(e) => setF({ ...f, date_to: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="w-per">الفترة</Label>
              <Select id="w-per" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })}>
                {Object.entries(PERIOD_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
            <div className="space-y-1.5"><Label htmlFor="w-vis">عدد الزوار</Label><Input id="w-vis" type="number" min={1} max={10} value={f.visitors} onChange={(e) => setF({ ...f, visitors: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} /></div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={f.auto_book} onChange={(e) => setF({ ...f, auto_book: e.target.checked })} /> احجز تلقائيًا عند توفر موعد</label>
            <p className="text-xs text-muted-foreground sm:col-span-3">عند توفر موعد مطابق نحجز أول موعد مرة واحدة فقط ثم تتوقف المراقبة. يبدأ الفحص فور إنشاء المراقبة.</p>
            <div className="sm:col-span-3"><Button disabled={create.isPending || !accountId}>بدء المراقبة</Button></div>
          </form>
          <div className="mt-2"><ErrorText error={create.error} /></div>
        </CardContent>
      </Card>

      {watches.length === 0 ? <p className="text-muted-foreground">لا توجد مراقبات. أنشئ واحدة لتصلك إشعارات المواعيد.</p> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {watches.map((w) => (
            <Card key={w.id}><CardContent className="space-y-3 pt-5">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-semibold">{label(w.account_id)}</p>
                  <p className="text-sm text-muted-foreground">{w.date_from} ← {w.date_to} · {PERIOD_AR[w.period]} · {w.visitors} زائر</p></div>
                <Badge tone={w.permit_id ? "good" : w.is_active ? "good" : "neutral"}>{w.permit_id ? "تم الحجز ✓" : w.is_active ? "قيد المراقبة" : "متوقفة"}</Badge>
              </div>
              {w.auto_book && <Badge tone="warn">حجز تلقائي</Badge>}
              {w.last_error && (
                <p className="text-sm text-destructive">
                  {w.last_error === "session_expired" ? "انتهت الجلسة. جدّدها من صفحة الحسابات ثم فعّل المراقبة."
                    : w.last_error === "unexpected_error" ? "حدث خطأ غير متوقع أثناء الفحص. راجع سجل الخادم."
                    : w.last_error}
                </p>
              )}
              {w.permit_id && <p className="text-sm text-primary">تم حجز موعد وتوقفت المراقبة. تجد التصريح ورمز QR في صفحة «التصاريح».</p>}
              {w.is_active && !w.last_checked_at && <p className="text-xs text-muted-foreground">بانتظار أول فحص… إن طال الانتظار اضغط «فحص الآن» أو تأكد من تشغيل Celery worker وbeat.</p>}
              {w.last_checked_at && <p className="text-xs text-muted-foreground">آخر فحص: {new Date(w.last_checked_at).toLocaleTimeString("ar-EG")}</p>}
              {result?.id === w.id && !w.permit_id && <p role="status" className="text-sm text-muted-foreground">لا توجد مواعيد مطابقة حاليًا. ستستمر المراقبة.</p>}
              <div className="flex flex-wrap gap-2">
                {w.permit_id ? (
                  <Button asChild size="sm"><Link href="/permits">عرض التصريح</Link></Button>
                ) : (
                  <Button size="sm" disabled={!w.is_active || (check.isPending && check.variables === w.id)}
                    onClick={() => check.mutate(w.id, { onSuccess: (d) => setResult({ id: w.id, booked: d.permit_id !== null }) })}>
                    {check.isPending && check.variables === w.id ? "جارٍ الفحص…" : "فحص الآن"}
                  </Button>
                )}
                {!w.permit_id && (
                  <Button variant="outline" size="sm" disabled={update.isPending}
                    onClick={() => (w.auto_book ? update.mutate({ id: w.id, patch: { auto_book: false } }) : setAutoTarget(w.id))}>
                    {w.auto_book ? "إلغاء الحجز التلقائي" : "تفعيل الحجز التلقائي"}
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => update.mutate({ id: w.id, patch: { is_active: !w.is_active } })}>{w.is_active ? "إيقاف" : "تفعيل"}</Button>
                <Button variant="ghost" size="sm" onClick={() => setToDelete(w.id)}>حذف</Button>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
      <ErrorText error={update.error ?? del.error ?? check.error} />
      <ConfirmDialog
        open={autoTarget !== null}
        tone="default"
        title="تفعيل الحجز التلقائي؟"
        description="عند ظهور أول موعد مطابق لهذه المراقبة سيحجزه النظام تلقائيًا باسم الحساب المحدد، ثم تتوقف المراقبة. يمكنك إلغاء التفعيل في أي وقت قبل ذلك."
        confirmLabel="نعم، فعّل الحجز التلقائي"
        busy={update.isPending}
        busyLabel="جارٍ التفعيل…"
        onCancel={() => setAutoTarget(null)}
        onConfirm={() => autoTarget !== null && update.mutate({ id: autoTarget, patch: { auto_book: true } }, { onSettled: () => setAutoTarget(null) })}
      />
      <ConfirmDialog
        open={toDelete !== null}
        title="حذف هذه المراقبة؟"
        description="ستتوقف متابعة هذه المواعيد ولن تصلك إشعارات عنها. التصاريح المحجوزة لا تتأثر."
        confirmLabel="حذف المراقبة"
        busy={del.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete !== null && del.mutate(toDelete, { onSettled: () => setToDelete(null) })}
      />
    </div>
  );
}
