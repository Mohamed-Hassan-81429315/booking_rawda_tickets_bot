"use client";
import { Bell, BellOff, CalendarCheck, ChevronDown, CheckCheck, CircleAlert, KeyRound, Ticket, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorText } from "@/components/error-text";
import { useDeleteNotifications, useNotifications, useReadAll, useReadMany } from "@/hooks/use-api";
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
  accountId?: number;
  booking?: { reference: string; date: string; period: string };
};

const SLOT_LEGACY = /موعد متاح: (\d{4}-\d{2}-\d{2}) \((\w+)\) - المتبقي (\d+)/;
const BOOKED_LEGACY = /تم الحجز: (\d{4}-\d{2}-\d{2}) \((\w+)\) - مرجع (\S+)/;
const GROUP_WINDOW_MS = 120_000;

function toItem(n: Notification): Item {
  const p = n.payload as { slots?: SlotInfo[]; total?: number; account_id?: number; reference?: string; date?: string; period?: string } | null;
  const base: Item = { ids: [n.id], kind: n.kind, created_at: n.created_at, read: n.is_read, message: n.message, slots: [], total: 0 };
  if (n.kind === "slot_available") {
    let slots = p?.slots ?? [];
    if (!slots.length) {
      const m = SLOT_LEGACY.exec(n.message);
      if (m) slots = [{ date: m[1], period: m[2], capacity_left: Number(m[3]) }];
    }
    return { ...base, slots, total: p?.total ?? slots.length, accountId: p?.account_id };
  }
  if (n.kind === "booked" || n.kind === "book_permit_success") {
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
  book_permit_success: { icon: Ticket, tone: "bg-primary text-primary-foreground" },
  session_expired: { icon: KeyRound, tone: "bg-accent text-accent-foreground" },
  error: { icon: CircleAlert, tone: "bg-destructive/10 text-destructive" },
} as const;

function titleOf(i: Item, locale: string, t: (source: string) => string) {
  switch (i.kind) {
    case "slot_available": return i.total > 1 ? `${i.total.toLocaleString(locale)} ${t("مواعيد متاحة")}` : t("موعد متاح");
    case "booked":
    case "book_permit_success": return t("تم الحجز بنجاح");
    case "session_expired": return t("انتهت جلسة الحساب");
    default: return t("تعذّر تنفيذ العملية");
  }
}

function timelineHref(locale: string, options: { date?: string; period?: string; accountId?: number } = {}): string {
  const query = new URLSearchParams();
  if (options.accountId) query.set("account_id", String(options.accountId));
  if (options.date) {
    query.set("date_from", options.date);
    query.set("date_to", options.date);
    query.set("focus_date", options.date);
  }
  if (options.period) query.set("focus_period", options.period);
  return `/${locale}/dashboard${query.size ? `?${query.toString()}` : ""}#available-slots`;
}

function notificationHref(item: Item, locale: string): string {
  if ((item.kind === "booked" || item.kind === "book_permit_success") && item.booking) {
    return `/${locale}/permits?focus=${encodeURIComponent(item.booking.reference)}`;
  }
  const slot = item.slots[0];
  return timelineHref(locale, {
    date: slot?.date,
    period: slot?.period,
    accountId: item.accountId,
  });
}

function NotificationCard({
  item,
  onRead,
  onNavigate,
}: {
  item: Item;
  onRead: (ids: number[]) => void;
  onNavigate?: () => void;
}) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const meta = KIND[item.kind as keyof typeof KIND] ?? KIND.error;
  const Icon = meta.icon;
  const shown = open ? item.slots : item.slots.slice(0, 3);
  const hidden = item.slots.length - 3;
  const navigate = () => {
    if (!item.read) onRead(item.ids);
    onNavigate?.();
    router.push(notificationHref(item, locale));
  };

  return (
    <li
      role="link"
      tabIndex={0}
      aria-label={`${titleOf(item, locale, t)}. ${t("فتح الإشعار")}`}
      onClick={navigate}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate();
        }
      }}
      className={cn("relative flex cursor-pointer gap-3 rounded-md p-3 transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", item.read ? "" : "bg-primary/5")}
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
                <li key={`${s.date}|${s.period}`}>
                  <button
                    type="button"
                    aria-label={`${shortDate(s.date, locale)}، ${t(PERIOD_AR[s.period] ?? s.period)}، ${s.capacity_left.toLocaleString(locale)} ${t("مقاعد")}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (!item.read) onRead(item.ids);
                      onNavigate?.();
                      router.push(timelineHref(locale, { date: s.date, period: s.period, accountId: item.accountId }));
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-start text-xs transition-all hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="font-medium">{shortDate(s.date, locale)}</span>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Badge tone="neutral">{t(PERIOD_AR[s.period] ?? s.period)}</Badge>
                      {s.capacity_left.toLocaleString(locale)} {t("مقاعد")}
                    </span>
                  </button>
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

        {(item.kind === "booked" || item.kind === "book_permit_success") && item.booking && (
          <p className="mt-1 text-sm text-muted-foreground">
            {shortDate(item.booking.date, locale)} · {t(PERIOD_AR[item.booking.period] ?? item.booking.period)}
            <span dir="ltr" className="mt-1 block text-start font-mono text-xs text-foreground">{item.booking.reference}</span>
          </p>
        )}

        {item.kind !== "slot_available" && !((item.kind === "booked" || item.kind === "book_permit_success") && item.booking) && (
          <p className="mt-1 text-sm text-muted-foreground">{t(item.message)}</p>
        )}
      </div>
      {!item.read && <span className="absolute end-2 top-3 h-2 w-2 rounded-full bg-primary" aria-label={t("غير مقروء")} />}
    </li>
  );
}

function DeleteNotificationsAction({
  count,
  compact = false,
  onDeleted,
}: {
  count: number;
  compact?: boolean;
  onDeleted?: () => void;
}) {
  const { t } = useLocale();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const remove = useDeleteNotifications();

  return (
    <>
      <div className={compact ? "min-w-0 flex-1" : undefined}>
        <Button
          type="button"
          variant={compact ? "ghost" : "outline"}
          size="sm"
          className={cn(
            "gap-1.5 text-destructive hover:text-destructive",
            compact ? "w-full" : "h-8 px-2 text-xs",
          )}
          disabled={count === 0 || remove.isPending}
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
          {t("حذف كل الإشعارات")}
        </Button>
        <ErrorText error={remove.error} />
      </div>
      <ConfirmDialog
        open={confirmOpen}
        title={t("حذف كل الإشعارات؟")}
        description={t("سيتم حذف جميع إشعاراتك نهائيًا، ولا يمكن التراجع عن ذلك.")}
        confirmLabel={t("حذف كل الإشعارات")}
        busy={remove.isPending}
        onConfirm={() => remove.mutate(undefined, {
          onSuccess: () => {
            setConfirmOpen(false);
            onDeleted?.();
          },
        })}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}

export function NotificationsMenu() {
  const { t, locale } = useLocale();
  const { data, isLoading, error } = useNotifications();
  const readMany = useReadMany();
  const readAll = useReadAll();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const items = useMemo(() => buildItems(data ?? []), [data]);
  const unread = (data ?? []).filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("الإشعارات")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        className="relative"
      >
        <Bell className="h-4 w-4" aria-hidden />
        {unread > 0 && (
          <span className="absolute -end-0.5 -top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-white">
            {unread > 99 ? "99+" : unread.toLocaleString(locale)}
          </span>
        )}
      </Button>
      {open && (
        <section
          role="dialog"
          aria-label={t("الإشعارات")}
          className="absolute top-full z-50 mt-2 flex w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xl ltr:end-0 rtl:start-0 sm:w-96"
        >
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2 font-semibold">
              <span>{t("الإشعارات")}</span>
              {unread > 0 && <Badge tone="warn">{unread.toLocaleString(locale)}</Badge>}
            </div>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={t("إغلاق")} onClick={() => setOpen(false)}>
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </header>
          <div className="max-h-[min(65vh,28rem)] overflow-y-auto [scrollbar-width:thin]">
            {error ? (
              <div className="p-4"><ErrorText error={error} /></div>
            ) : isLoading ? (
              <div className="space-y-3 p-4" aria-busy>{[0, 1, 2].map((n) => <div key={n} className="h-16 animate-pulse rounded-md bg-muted" />)}</div>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t("لا توجد إشعارات بعد")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <NotificationCard key={item.ids[0]} item={item} onRead={(ids) => readMany.mutate(ids)} onNavigate={() => setOpen(false)} />
                ))}
              </ul>
            )}
          </div>
          <footer className="border-t border-border p-2">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-w-0 flex-1 gap-1.5 whitespace-nowrap text-xs"
                disabled={unread === 0 || readAll.isPending}
                onClick={() => readAll.mutate()}
              >
                <CheckCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {t("تحديد الكل كمقروء")}
              </Button>
              <DeleteNotificationsAction count={data?.length ?? 0} compact onDeleted={() => setOpen(false)} />
            </div>
            <ErrorText error={readAll.error} />
          </footer>
        </section>
      )}
    </div>
  );
}

export function NotificationsPanel() {
  const { t, locale } = useLocale();
  const { data, isLoading, error } = useNotifications();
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4" aria-hidden /> {t("الإشعارات")}
            {unread > 0 && <Badge tone="warn">{unread.toLocaleString(locale)}</Badge>}
          </CardTitle>
          <div className="flex flex-wrap items-center justify-end gap-1">
            {unread > 0 && (
              <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden /> {t("تحديد الكل كمقروء")}
              </Button>
            )}
            <DeleteNotificationsAction count={data?.length ?? 0} />
          </div>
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
        {error ? (
          <ErrorText error={error} />
        ) : isLoading ? (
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
