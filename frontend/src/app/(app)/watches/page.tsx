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
import { useLocale } from "@/lib/locale";

export default function WatchesPage() {
  const { t, locale } = useLocale();
  const { data: accounts = [] } = useAccounts();
  const { data: watches = [] } = useWatches();
  const create = useCreateWatch();
  const update = useUpdateWatch();
  const del = useDeleteWatch();
  const check = useCheckWatch();
  const [result, setResult] = useState<{ id: number; booked: boolean } | null>(null);
  const [f, setF] = useState({ account_id: 0, date_from: todayISO(1), date_to: todayISO(14), period: "any", visitors: 1, auto_book: false, email_on_booking: false, email_on_slot_found: false });
  const [toDelete, setToDelete] = useState<number | null>(null);
  const accountId = f.account_id || accounts.find((a) => a.status === "active")?.id || 0;
  const label = (id: number) => accounts.find((a) => a.id === id)?.label ?? "—";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("مراقبة المواعيد")}</h1>
      <Card>
        <CardHeader><CardTitle>{t("مراقبة جديدة")}</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); create.mutate({ ...f, account_id: accountId }); }}>
            <div className="space-y-1.5"><Label htmlFor="w-acc">{t("الحساب")}</Label>
              <Select id="w-acc" required value={accountId} onChange={(e) => setF({ ...f, account_id: Number(e.target.value) })}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select></div>
            <div className="space-y-1.5"><Label htmlFor="w-from">{t("من")}</Label><Input id="w-from" type="date" required value={f.date_from} onChange={(e) => setF({ ...f, date_from: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="w-to">{t("إلى")}</Label><Input id="w-to" type="date" required value={f.date_to} onChange={(e) => setF({ ...f, date_to: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="w-per">{t("الفترة")}</Label>
              <Select id="w-per" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })}>
                {Object.entries(PERIOD_AR).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</Select></div>
            <div className="space-y-1.5"><Label htmlFor="w-vis">{t("عدد الزوار")}</Label><Input id="w-vis" type="number" min={1} max={10} value={f.visitors} onChange={(e) => setF({ ...f, visitors: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} /></div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={f.auto_book} onChange={(e) => setF({ ...f, auto_book: e.target.checked, email_on_booking: e.target.checked && f.email_on_booking })} /> {t("احجز تلقائيًا عند توفر موعد")}</label>
            <label className="flex items-center gap-2 text-sm sm:col-span-3">
              <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={f.email_on_booking} disabled={!f.auto_book} onChange={(e) => setF({ ...f, email_on_booking: e.target.checked })} />
              {t("أرسل التصريح إلى بريدي الإلكتروني بعد نجاح الحجز التلقائي")}
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-3">{t("يُرسل التصريح فقط بعد نجاح الحجز التلقائي؛ لتلقي المواعيد عبر البريد، فعّل خيار إشعارات المواعيد.")}</p>
            <label className="flex items-center gap-2 text-sm sm:col-span-3">
              <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={f.email_on_slot_found} onChange={(e) => setF({ ...f, email_on_slot_found: e.target.checked })} />
              {t("أرسل لي المواعيد المتاحة عبر البريد الإلكتروني")}
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-3">{t("يعمل هذا الخيار سواء كان الحجز التلقائي مفعّلًا أم لا. تُرسل المواعيد الجديدة في رسائل، بحد أقصى 10 مواعيد لكل رسالة.")}</p>
            <p className="text-xs text-muted-foreground sm:col-span-3">{t("يبدأ الفحص فور إنشاء المراقبة. عند تفعيل الحجز التلقائي، يُحجز كل موعد متاح يطابق الفترة المختارة مرة واحدة، وتستمر المراقبة لاكتشاف مواعيد أخرى. يتضمن كل تصريح عدد الزوار المحدد.")}</p>
            <div className="sm:col-span-3"><Button disabled={create.isPending || !accountId}>{t("بدء المراقبة")}</Button></div>
          </form>
          <div className="mt-2"><ErrorText error={create.error} /></div>
        </CardContent>
      </Card>

      {watches.length === 0 ? <p className="text-muted-foreground">{t("لا توجد مراقبات. أنشئ واحدة لتصلك إشعارات المواعيد.")}</p> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {watches.map((w) => (
            <Card key={w.id}><CardContent className="space-y-3 pt-5">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-semibold">{label(w.account_id)}</p>
                  <p className="text-sm text-muted-foreground">{w.date_from} ← {w.date_to} · {t(PERIOD_AR[w.period] ?? w.period)} · {w.visitors.toLocaleString(locale)} {t("زائر")}</p></div>
                <Badge tone={w.is_active || w.permit_count ? "good" : "neutral"}>
                  {w.is_active ? (w.permit_count ? `${t("حجز")} ${w.permit_count.toLocaleString(locale)} · ${t("متابعة")}` : t("قيد المراقبة"))
                    : w.permit_count ? `${t("حجز")} ${w.permit_count.toLocaleString(locale)} ${t("تصريح")}` : t("متوقفة")}
                </Badge>
              </div>
              {w.auto_book && <Badge tone="warn">{t("حجز تلقائي")}</Badge>}
              {w.last_error && (
                <p className="text-sm text-destructive">
                  {w.last_error === "session_expired" ? t("انتهت الجلسة. جدّدها من صفحة الحسابات ثم فعّل المراقبة.")
                    : w.last_error === "slots_taken" ? t("المواعيد المتاحة حُجزت قبل إتمام الحجز. تستمر المراقبة.")
                    : w.last_error === "unexpected_error" ? t("حدث خطأ غير متوقع أثناء الفحص. راجع سجل الخادم.")
                    : t(w.last_error)}
                </p>
              )}
              {w.permit_count > 0 && (
                <p className="text-sm text-primary">
                  {t("تم حجز")} {w.permit_count.toLocaleString(locale)} {t("تصريح")}{w.is_active ? ` ${t("والمراقبة مستمرة للمواعيد المطابقة الأخرى.")}` : ` ${t("والمراقبة متوقفة.")}`}
                  {" "}{t("تجد التصاريح ورموز QR في صفحة «التصاريح».")}
                </p>
              )}
              {w.is_active && !w.last_checked_at && <p className="text-xs text-muted-foreground">{t("بانتظار أول فحص… إن طال الانتظار اضغط «فحص الآن» أو تأكد من تشغيل Celery worker وbeat.")}</p>}
              {w.last_checked_at && <p className="text-xs text-muted-foreground">{t("آخر فحص:")} {new Date(w.last_checked_at).toLocaleTimeString(locale)}</p>}
              {result?.id === w.id && result.booked && (
                <p role="status" className="flex items-center gap-2 text-sm text-primary">
                  {t("تم الحجز بنجاح.")}
                  <Link className="font-semibold underline underline-offset-4" href="/permits">{t("عرض التصاريح")}</Link>
                </p>
              )}
              {result?.id === w.id && !result.booked && !w.last_error && (
                <p role="status" className="text-sm text-muted-foreground">
                  {t("اكتمل الفحص وتستمر المراقبة.")}
                  {w.auto_book ? ` ${t("سيُحجز كل موعد مطابق جديد عند توفره.")}` : ` ${t("الحجز التلقائي غير مفعّل لهذه المراقبة.")}`}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {w.permit_id && <Button asChild size="sm"><Link href="/permits">{t("عرض التصاريح")}</Link></Button>}
                {w.is_active && (
                  <Button size="sm" disabled={!w.is_active || (check.isPending && check.variables === w.id)}
                    onClick={() => {
                      setResult(null);
                      check.mutate(w.id, { onSuccess: (d) => setResult({ id: w.id, booked: d.permit_count > w.permit_count }) });
                    }}>
                    {check.isPending && check.variables === w.id ? t("جارٍ الفحص…") : t("فحص الآن")}
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => update.mutate({ id: w.id, patch: { is_active: !w.is_active } })}>{w.is_active ? t("إيقاف") : t("تفعيل")}</Button>
                <Button variant="ghost" size="sm" onClick={() => setToDelete(w.id)}>{t("حذف")}</Button>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
      <ErrorText error={update.error ?? del.error ?? check.error} />
      <ConfirmDialog
        open={toDelete !== null}
        title={t("حذف هذه المراقبة؟")}
        description={t("ستتوقف متابعة هذه المواعيد ولن تصلك إشعارات عنها. التصاريح المحجوزة لا تتأثر.")}
        confirmLabel={t("حذف المراقبة")}
        busy={del.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete !== null && del.mutate(toDelete, { onSettled: () => setToDelete(null) })}
      />
    </div>
  );
}
