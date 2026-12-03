"use client";
import { useEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { NotificationsPanel } from "@/components/notifications-panel";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccounts, useBook, useSlots } from "@/hooks/use-api";
import { PERIOD_AR, fmtDate, todayISO } from "@/lib/utils";
import Link from "next/link";
import { useLocale } from "@/lib/locale";

export default function DashboardPage() {
  const { t, locale } = useLocale();
  const { data: accounts = [] } = useAccounts();
  const active = accounts.filter((a) => a.status === "active");
  const [accountId, setAccountId] = useState<number | null>(null);
  const [from, setFrom] = useState(todayISO(1));
  const [to, setTo] = useState(todayISO(7));
  const [visitors, setVisitors] = useState(1);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryAccountId = Number(params.get("account_id"));
    const queryFrom = params.get("date_from");
    const queryTo = params.get("date_to");
    const queryVisitors = Number(params.get("visitors"));
    if (Number.isInteger(queryAccountId) && queryAccountId > 0) setAccountId(queryAccountId);
    if (queryFrom && /^\d{4}-\d{2}-\d{2}$/.test(queryFrom)) setFrom(queryFrom);
    if (queryTo && /^\d{4}-\d{2}-\d{2}$/.test(queryTo)) setTo(queryTo);
    if (Number.isInteger(queryVisitors) && queryVisitors >= 1 && queryVisitors <= 10) setVisitors(queryVisitors);
  }, []);

  useEffect(() => {
    if (accountId === null && active.length) setAccountId(active[0].id);
  }, [active, accountId]);

  const slots = useSlots(accountId, from, to);
  const book = useBook();
  const open = (slots.data ?? []).filter((s) => s.capacity_left > 0 && s.capacity_left >= visitors);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="space-y-4">
        <h1 id="available-slots" className="scroll-mt-24 text-2xl font-bold">{t("المواعيد المتاحة الآن")}</h1>
        {active.length === 0 ? (
          <Card><CardContent className="pt-5 text-sm text-muted-foreground">{t("لا يوجد حساب بجلسة فعّالة. فعّل حسابًا من صفحة «الحسابات» لعرض المواعيد.")}</CardContent></Card>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-1"><Label htmlFor="acc">{t("الحساب")}</Label>
                <Select id="acc" value={accountId ?? ""} onChange={(e) => setAccountId(Number(e.target.value))}>{active.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select></div>
              <div className="space-y-1.5"><Label htmlFor="from">{t("من")}</Label><Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="to">{t("إلى")}</Label><Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="vis">{t("عدد الزوار")}</Label><Input id="vis" type="number" min={1} max={10} value={visitors} onChange={(e) => setVisitors(Math.min(10, Math.max(1, Number(e.target.value) || 1)))} /></div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Button variant="outline" size="sm" disabled={slots.isFetching} onClick={() => slots.refetch()}>
                {slots.isFetching ? t("جارٍ البحث…") : t("ابحث الآن")}
              </Button>
              {slots.data && <p className="text-xs text-muted-foreground">{t("آخر تحديث تلقائي كل ٥ ثوانٍ")}</p>}
            </div>
            <ErrorText error={slots.error ?? book.error} />
            {slots.isFetching && !slots.data ? <p className="text-muted-foreground">{t("جارٍ البحث…")}</p> : open.length === 0 ? (
              <p className="text-muted-foreground">{t("لا توجد مواعيد متاحة في هذه الفترة. أنشئ مراقبة لتُبلَّغ فور توفر موعد.")}</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                {open.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 p-4">
                    <div><p className="font-medium">{fmtDate(s.date, locale)}</p><p className="text-sm text-muted-foreground">{t(PERIOD_AR[s.period] ?? s.period)} · {t("المتبقي")} {s.capacity_left.toLocaleString(locale)}</p></div>
                    <Button size="sm" disabled={book.isPending} onClick={() => accountId && book.mutate({ account_id: accountId, slot_id: s.id, date: s.date, period: s.period, visitors })}>{t("احجز")}</Button>
                  </li>
                ))}
              </ul>
            )}
            {book.isSuccess && (
              <p role="status" className="flex items-center gap-2 text-sm text-primary">
                {t("تم الحجز بنجاح.")}
                <Link className="font-semibold underline underline-offset-4" href="/permits">{t("عرض التصريح ورمز QR")}</Link>
              </p>
            )}
          </>
        )}
      </section>

      <aside>
        <NotificationsPanel />
      </aside>
    </div>
  );
}
