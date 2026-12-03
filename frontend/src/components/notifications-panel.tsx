"use client";
import { Bell, BellOff, CalendarCheck, ChevronDown, CheckCheck, CircleAlert, KeyRound, Ticket } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNotifications, useReadAll, useReadMany } from "@/hooks/use-api";
import type { Notification } from "@/lib/types";
import { PERIOD_AR, cn, dayLabel, parseUtc, shortDate, timeAgo } from "@/lib/utils";
import { useLocale } from "@/lib/locale";

type SlotInfo = { date: string; period: string; capacity_left: number };
type Item = {
  ids: number[];
  kind: string;
  created_at: string;
  read: boolean;
  message: string;
  slots: SlotInfo[];
  total: number;
  booking?: { reference: string; date: string; period: string };
};

const SLOT_LEGACY = /موعد متاح: (\d{4}-\d{2}-\d{2}) \((\w+)\) - المتبقي (\d+)/;
const BOOKED_LEGACY = /تم الحجز: (\d{4}-\d{2}-\d{2}) \((\w+)\) - مرجع (\S+)/;
const GROUP_WINDOW_MS = 120_000;

function toItem(n: Notification): Item {
  const p = n.payload as { slots?: SlotInfo[]; total?: number; reference?: string; date?: string; period?: string } | null;
  const base: Item = { ids: [n.id], kind: n.kind, created_at: n.created_at, read: n.is_read, message: n.message, slots: [], total: 0 };
  if (n.kind === "slot_available") {
    let slots = p?.slots ?? [];
    if (!slots.length) {
      const m = SLOT_LEGACY.exec(n.message);
      if (m) slots = [{ date: m[1], period: m[2], capacity_left: Number(m[3]) }];
    }
    return { ...base, slots, total: p?.total ?? slots.length };
  }
  if (n.kind === "booked") {
    const m = BOOKED_LEGACY.exec(n.message);
    const reference = p?.reference ?? m?.[3];
    const date = p?.date ?? m?.[1];
    const period = p?.period ?? m?.[2];
    if (reference && date && period) return { ...base, booking: { reference, date, period } };
  }
  return base;
}

/** Newest first. Slot alerts that arrive within two minutes of each other become one card. */
function buildItems(list: Notification[]): Item[] {
  const out: Item[] = [];
  for (const item of list.map(toItem)) {
    const prev = out[out.length - 1];
    const close = prev && Math.abs(parseUtc(prev.created_at).getTime() - parseUtc(item.created_at).getTime()) <= GROUP_WINDOW_MS;
    if (prev && close && prev.kind === "slot_available" && item.kind === "slot_available" && item.slots.length) {
      const seen = new Set(prev.slots.map((s) => `${s.date}|${s.period}`));
      prev.slots = [...prev.slots, ...item.slots.filter((s) => !seen.has(`${s.date}|${s.period}`))];
      prev.total = prev.slots.length;
      prev.ids.push(...item.ids);
      prev.read = prev.read && item.read;
    } else {
      out.push(item);
    }
  }
  return out;
}

const KIND = {
  slot_available: { icon: CalendarCheck, tone: "bg-primary/10 text-primary" },
  booked: { icon: Ticket, tone: "bg-primary text-primary-foreground" },
  session_expired: { icon: KeyRound, tone: "bg-accent text-accent-foreground" },
  error: { icon: CircleAlert, tone: "bg-destructive/10 text-destructive" },
} as const;

function titleOf(i: Item, locale: string, t: (source: string) => string) {
  switch (i.kind) {
    case "slot_available": return i.total > 1 ? `${i.total.toLocaleString(locale)} ${t("مواعيد متاحة")}` : t("موعد متاح");
    case "booked": return t("تم الحجز بنجاح");
    case "session_expired": return t("انتهت جلسة الحساب");
    default: return t("تعذّر تنفيذ العملية");
  }
}

function NotificationCard({ item, onRead }: { item: Item; onRead: (ids: number[]) => void }) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const meta = KIND[item.kind as keyof typeof KIND] ?? KIND.error;
  const Icon = meta.icon;
  const shown = open ? item.slots : item.slots.slice(0, 3);
  const hidden = item.slots.length - 3;

  return (
    <li
      onClick={() => !item.read && onRead(item.ids)}
      className={cn("relative flex gap-3 rounded-md p-3 transition-colors", item.read ? "" : "cursor-pointer bg-primary/5 hover:bg-primary/10")}
    >
      <span className={cn("mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full", meta.tone)}><Icon className="h-4 w-4" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={cn("text-sm", item.read ? "font-medium" : "font-semibold")}>{titleOf(item, locale, t)}</p>
          <time className="shrink-0 pt-0.5 text-xs text-muted-foreground" dateTime={item.created_at} title={parseUtc(item.created_at).toLocaleString(locale)}>
            {timeAgo(item.created_at, locale)}
          </time>
        </div>

        {item.kind === "slot_available" && item.slots.length > 0 && (
          <>
            <ul className="mt-2 space-y-1.5">
              {shown.map((s) => (
                <li key={`${s.date}|${s.period}`} className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs">
                  <span className="font-medium">{shortDate(s.date, locale)}</span>
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Badge tone="neutral">{t(PERIOD_AR[s.period] ?? s.period)}</Badge>
                    {s.capacity_left.toLocaleString(locale)} {t("مقاعد")}
                  </span>
                </li>
              ))}
            </ul>
            {hidden > 0 && (
              <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(!open); }} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                {open ? t("عرض أقل") : `${t("عرض")} ${hidden.toLocaleString(locale)} ${t("موعدًا آخر")}`}
                <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden />
              </button>
            )}
          </>
        )}

        {item.kind === "booked" && item.booking && (
          <p className="mt-1 text-sm text-muted-foreground">
            {shortDate(item.booking.date, locale)} · {t(PERIOD_AR[item.booking.period] ?? item.booking.period)}
            <span dir="ltr" className="mt-1 block text-start font-mono text-xs text-foreground">{item.booking.reference}</span>
          </p>
        )}

        {item.kind !== "slot_available" && !(item.kind === "booked" && item.booking) && (
          <p className="mt-1 text-sm text-muted-foreground">{t(item.message)}</p>
        )}
      </div>
      {!item.read && <span className="absolute end-2 top-3 h-2 w-2 rounded-full bg-primary" aria-label={t("غير مقروء")} />}
    </li>
  );
}

export function NotificationsPanel() {
  const { t, locale } = useLocale();
  const { data, isLoading } = useNotifications();
  const readMany = useReadMany();
  const readAll = useReadAll();
  const [onlyUnread, setOnlyUnread] = useState(false);

  const items = useMemo(() => buildItems(data ?? []), [data]);
  const unread = (data ?? []).filter((n) => !n.is_read).length;
  const visible = onlyUnread ? items.filter((i) => !i.read) : items;

  const groups = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const i of visible) {
      const k = dayLabel(i.created_at, locale);
      map.set(k, [...(map.get(k) ?? []), i]);
    }
    return [...map.entries()];
  }, [visible, locale]);

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4" aria-hidden /> {t("الإشعارات")}
            {unread > 0 && <Badge tone="warn">{unread.toLocaleString(locale)}</Badge>}
          </CardTitle>
          {unread > 0 && (
            <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
              <CheckCheck className="h-3.5 w-3.5" aria-hidden /> {t("تحديد الكل كمقروء")}
            </Button>
          )}
        </div>
        <div className="flex gap-1 rounded-md bg-muted p-1 text-xs" role="tablist" aria-label={t("تصفية الإشعارات")}>
          {[{ v: false, l: "الكل" }, { v: true, l: "غير المقروءة" }].map((tab) => (
            <button key={tab.l} role="tab" aria-selected={onlyUnread === tab.v} onClick={() => setOnlyUnread(tab.v)}
              className={cn("flex-1 rounded-sm py-1.5 font-medium transition-colors", onlyUnread === tab.v ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {t(tab.l)}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3" aria-busy>{[0, 1, 2].map((n) => <div key={n} className="h-16 animate-pulse rounded-md bg-muted" />)}</div>
        ) : groups.length === 0 ? (
          <div className="grid place-items-center gap-2 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground"><BellOff className="h-5 w-5" aria-hidden /></span>
            <p className="text-sm font-medium">{onlyUnread ? t("لا توجد إشعارات غير مقروءة") : t("لا توجد إشعارات بعد")}</p>
            {!onlyUnread && <p className="max-w-[16rem] text-xs text-muted-foreground">{t("أنشئ مراقبة من صفحة «المراقبة» وستصلك هنا تنبيهات المواعيد والتصاريح.")}</p>}
          </div>
        ) : (
          <div className="max-h-[32rem] space-y-4 overflow-y-auto pe-1 [scrollbar-width:thin]">
            {groups.map(([label, list]) => (
              <section key={label} aria-label={label}>
                <h3 className="mb-1 px-1 text-xs font-semibold text-muted-foreground">{label}</h3>
                <ul className="space-y-1">{list.map((i) => <NotificationCard key={i.ids[0]} item={i} onRead={(ids) => readMany.mutate(ids)} />)}</ul>
              </section>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
