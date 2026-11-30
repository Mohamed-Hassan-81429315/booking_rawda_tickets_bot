"use client";
import { Share2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAccounts, usePermits, useQrBlob } from "@/hooks/use-api";
import type { Account, Permit } from "@/lib/types";
import { PERIOD_AR, cn, shortDate } from "@/lib/utils";

async function sharePermit(p: Permit, name: string, qrUrl: string | undefined) {
  const text = `تصريح الروضة - ${name}\n${shortDate(p.slot_date)} · ${PERIOD_AR[p.slot_period] ?? p.slot_period}\n${p.reference}`;
  try {
    if (qrUrl) {
      const blob = await (await fetch(qrUrl)).blob();
      const file = new File([blob], `permit-${p.reference}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "تصريح الروضة", text });
        return;
      }
    }
    if (navigator.share) {
      await navigator.share({ title: "تصريح الروضة", text });
      return;
    }
    if (qrUrl) {
      const a = document.createElement("a");
      a.href = qrUrl;
      a.download = `permit-${p.reference}.png`;
      a.click();
    }
  } catch {
    /* user cancelled the share sheet */
  }
}

function CardDialog({ p, name, qrUrl, onClose }: { p: Permit; name: string; qrUrl?: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={onClose} role="dialog" aria-modal="true" aria-label="بطاقة التصريح">
      <div className="relative w-full max-w-sm rounded-xl bg-card p-6 text-center shadow-lg" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="إغلاق" className="absolute end-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted"><X className="h-5 w-5" /></button>
        <h2 dir="auto" className="text-xl font-bold uppercase tracking-wide">{name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{shortDate(p.slot_date)} · {PERIOD_AR[p.slot_period] ?? p.slot_period}</p>
        {qrUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrUrl} alt={`رمز QR للتصريح ${p.reference}`} className="mx-auto mt-4 h-60 w-60 rounded-lg bg-white p-3" />
        ) : <p className="mt-6 text-sm text-muted-foreground">لا يوجد رمز</p>}
        <p dir="ltr" className="mt-3 font-mono text-sm text-muted-foreground">{p.reference}</p>
      </div>
    </div>
  );
}

function Ticket({ p, account }: { p: Permit; account?: Account }) {
  const qr = useQrBlob(p.id, p.has_qr);
  const [open, setOpen] = useState(false);
  const ok = p.status === "confirmed";
  const name = account?.label ?? "—";
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-start gap-4 p-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h2 dir="auto" className="truncate text-base font-bold uppercase tracking-wide">{name}</h2>
            <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium", ok ? "bg-primary/10 text-primary" : "bg-accent text-accent-foreground")}>
              {ok ? "تصريح نشط" : "يحتاج مراجعة"}
            </span>
          </div>
          {account?.identifier && <p dir="ltr" className="truncate text-start text-xs text-muted-foreground">{account.identifier}</p>}
          <p className="text-xs text-muted-foreground">التاريخ: {shortDate(p.slot_date)}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            وقت الحضور:
            <span className="rounded-md bg-rose-100 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">{PERIOD_AR[p.slot_period] ?? p.slot_period}</span>
            <span>· {p.visitors} زائر</span>
          </p>
          {!ok && <p className="text-xs text-destructive">لم نتمكن من قراءة رمز QR تلقائيًا. تحقق من التصريح داخل نسك.</p>}
        </div>
        <div className="flex w-24 shrink-0 flex-col items-center gap-1.5">
          {qr.data ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr.data} alt={`رمز QR للتصريح ${p.reference}`} className="h-24 w-24 rounded-md border border-border bg-white p-1" />
          ) : (
            <div className="grid h-24 w-24 place-items-center rounded-md border border-dashed border-border text-center text-[11px] text-muted-foreground">{p.has_qr ? "جارٍ التحميل…" : "لا يوجد رمز"}</div>
          )}
          <p dir="ltr" className="max-w-full truncate font-mono text-[11px] text-muted-foreground">{p.reference}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border p-3">
        <button type="button" onClick={() => setOpen(true)} className="rounded-md border border-border bg-card py-2.5 text-sm font-medium transition-colors hover:bg-muted">عرض البطاقة</button>
        <button type="button" onClick={() => sharePermit(p, name, qr.data)} className="flex items-center justify-center gap-2 rounded-md bg-[hsl(var(--brand))] py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90">
          <Share2 className="h-4 w-4" aria-hidden /> مشاركة
        </button>
      </div>
      {open && <CardDialog p={p} name={name} qrUrl={qr.data} onClose={() => setOpen(false)} />}
    </article>
  );
}

export default function PermitsPage() {
  const { data = [], isLoading } = usePermits();
  const { data: accounts = [] } = useAccounts();
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="text-2xl font-bold">التصاريح</h1>
      {isLoading ? <p className="text-muted-foreground">جارٍ التحميل…</p> : data.length === 0 ? <p className="text-muted-foreground">لا توجد تصاريح بعد. ستظهر هنا فور إتمام أي حجز.</p> : (
        <div className="space-y-4">{data.map((p) => <Ticket key={p.id} p={p} account={byId.get(p.account_id)} />)}</div>
      )}
    </div>
  );
}
