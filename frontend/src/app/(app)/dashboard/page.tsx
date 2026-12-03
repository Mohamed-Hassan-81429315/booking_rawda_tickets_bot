"use client";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccounts, useBook, useSlots } from "@/hooks/use-api";
import { PERIOD_AR, fmtDate, todayISO } from "@/lib/utils";
import Link from "next/link";
import { useLocale } from "@/lib/locale";

export default function DashboardPage() {
  const { t, locale } = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { data: accounts = [] } = useAccounts();
  const active = accounts.filter((a) => a.status === "active");
  const [accountId, setAccountId] = useState<number | null>(null);
  const [from, setFrom] = useState(todayISO(1));
  const [to, setTo] = useState(todayISO(7));
  const [visitors, setVisitors] = useState(1);
  const [pendingSlotId, setPendingSlotId] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ date: string; period: string } | null>(null);
  const [spotlightSlot, setSpotlightSlot] = useState<string | null>(null);
  const focusedTarget = `${focusTarget?.date ?? ""}|${focusTarget?.period ?? ""}`;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryAccountId = Number(params.get("account_id"));
    const queryFrom = params.get("date_from");
    const queryTo = params.get("date_to");
    const queryVisitors = Number(params.get("visitors"));
    const focusDate = params.get("focus_date");
    const focusPeriod = params.get("focus_period");
    if (Number.isInteger(queryAccountId) && queryAccountId > 0) setAccountId(queryAccountId);
    if (queryFrom && /^\d{4}-\d{2}-\d{2}$/.test(queryFrom)) setFrom(queryFrom);
    if (queryTo && /^\d{4}-\d{2}-\d{2}$/.test(queryTo)) setTo(queryTo);
    if (Number.isInteger(queryVisitors) && queryVisitors >= 1 && queryVisitors <= 10) setVisitors(queryVisitors);
    if (focusDate && /^\d{4}-\d{2}-\d{2}$/.test(focusDate) && focusPeriod) {
      setFocusTarget({ date: focusDate, period: focusPeriod });
    }
  }, []);

  useEffect(() => {
    if (accountId === null && active.length) setAccountId(active[0].id);
  }, [active, accountId]);

  const slots = useSlots(accountId, from, to);
  const book = useBook();
  const open = (slots.data ?? []).filter((s) => s.capacity_left > 0 && s.capacity_left >= visitors);

  useEffect(() => {
    if (!focusTarget || slots.isLoading) return;
    const match = open.find((slot) => slot.date === focusTarget.date && slot.period === focusTarget.period);
    if (!match) return;
    const key = `${match.date}|${match.period}`;
    setSpotlightSlot(key);
    document.getElementById(`timeline-${encodeURIComponent(key)}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

    const params = new URLSearchParams(window.location.search);
    params.delete("focus_date");
    params.delete("focus_period");
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ""}#available-slots`, { scroll: false });
    setFocusTarget(null);
  }, [focusTarget, open, pathname, router, slots.isLoading]);

  useEffect(() => {
    if (!spotlightSlot) return;
    const timer = window.setTimeout(() => setSpotlightSlot(null), 5000);
    return () => window.clearTimeout(timer);
  }, [spotlightSlot]);

  return (
    <div className="mx-auto max-w-5xl">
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
                  <li
                    id={`timeline-${encodeURIComponent(`${s.date}|${s.period}`)}`}
                    key={s.id}
                    className={`flex items-center justify-between gap-3 rounded-lg p-4 transition-all duration-500 ${spotlightSlot === `${s.date}|${s.period}` ? "bg-primary/10 ring-4 ring-primary shadow-[0_0_30px_rgba(20,64,58,0.4)]" : ""}`}
                  >
                    <div><p className="font-medium">{fmtDate(s.date, locale)}</p><p className="text-sm text-muted-foreground">{t(PERIOD_AR[s.period] ?? s.period)} · {t("المتبقي")} {s.capacity_left.toLocaleString(locale)}</p></div>
                    <Button
                      size="sm"
                      disabled={book.isPending || accountId === null}
                      aria-busy={book.isPending && pendingSlotId === s.id}
                      className={book.isPending && pendingSlotId !== s.id ? "disabled:opacity-100" : ""}
                      onClick={() => {
                        if (!accountId) return;
                        setPendingSlotId(s.id);
                        book.mutate(
                          { account_id: accountId, slot_id: s.id, date: s.date, period: s.period, visitors },
                          { onSettled: () => setPendingSlotId(null) },
                        );
                      }}
                    >
                      {book.isPending && pendingSlotId === s.id ? (
                        <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{t("جارٍ الحجز…")}</>
                      ) : t("احجز")}
                    </Button>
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

    </div>
  );
}
