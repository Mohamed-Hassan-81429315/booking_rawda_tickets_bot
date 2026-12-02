"use client";
import { Check, Download, Mail, MessageSquare, Send, Share2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { useAccounts, usePermits, useQrBlob } from "@/hooks/use-api";
import type { Account, Permit } from "@/lib/types";
import { PERIOD_AR, cn, shortDate } from "@/lib/utils";

function permitText(p: Permit, name: string) {
  return `هذا هو تصريح ${name} يوم ${shortDate(p.slot_date)} ${PERIOD_AR[p.slot_period] ?? p.slot_period} لعدد ${p.visitors} زائر`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Renders a clean permit card (name, date, QR, reference) to a PNG blob. */
async function buildCardBlob(p: Permit, name: string, qrUrl: string): Promise<Blob> {
  const W = 720, H = 960, dpr = 2;
  const c = document.createElement("canvas");
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext("2d")!;
  g.scale(dpr, dpr);
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#14403a"; g.fillRect(0, 0, W, 120);
  g.textAlign = "center"; g.direction = "rtl";
  g.fillStyle = "#ffffff"; g.font = `700 38px ${font}`;
  g.fillText("تصريح الروضة الشريفة", W / 2, 76);
  g.fillStyle = "#14403a"; g.font = `700 44px ${font}`;
  g.fillText(name.toUpperCase(), W / 2, 200, W - 80);
  g.fillStyle = "#5b6b67"; g.font = `500 28px ${font}`;
  g.fillText(`${shortDate(p.slot_date)} · ${PERIOD_AR[p.slot_period] ?? p.slot_period} · ${p.visitors} زائر`, W / 2, 252, W - 80);
  const img = await loadImage(qrUrl);
  g.strokeStyle = "#d5dcd9"; g.lineWidth = 2;
  g.strokeRect(110, 300, 500, 500);
  g.drawImage(img, 130, 320, 460, 460);
  g.direction = "ltr"; g.fillStyle = "#5b6b67"; g.font = "500 28px ui-monospace, monospace";
  g.fillText(p.reference, W / 2, 870);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}

async function downloadPermit(p: Permit, name: string, qrUrl: string | undefined) {
  if (!qrUrl) return;
  let href = qrUrl, revoke = false;
  try {
    href = URL.createObjectURL(await buildCardBlob(p, name, qrUrl));
    revoke = true;
  } catch { /* fall back to the raw QR image */ }
  const a = document.createElement("a");
  a.href = href;
  a.download = `permit-${p.reference}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.5 14.4c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.04 2a9.9 9.9 0 0 0-8.43 15.1L2 22l5.05-1.32A9.9 9.9 0 1 0 12.04 2m0 18.1a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3 .78.8-2.92-.2-.31a8.2 8.2 0 1 1 6.88 3.77" />
    </svg>
  );
}
function XIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z" /></svg>;
}
function FacebookIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d="M13.5 22v-8.2h2.8l.42-3.2H13.5V8.56c0-.93.26-1.56 1.6-1.56h1.7V4.14A22.7 22.7 0 0 0 14.32 4c-2.46 0-4.14 1.5-4.14 4.25v2.35H7.4v3.2h2.78V22z" /></svg>;
}

function ShareDialog({ p, name, qrUrl, onClose }: { p: Permit; name: string; qrUrl?: string; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  const canNative = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const text = permitText(p, name);
  const enc = encodeURIComponent(text);

  useEffect(() => {
    let alive = true;
    if (qrUrl) buildCardBlob(p, name, qrUrl).then((b) => alive && setBlob(b)).catch(() => {});
    return () => { alive = false; };
  }, [p, name, qrUrl]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const file = () => (blob ? new File([blob], `permit-${p.reference}.png`, { type: "image/png" }) : null);

  // Real image + caption share (OS share sheet: WhatsApp, Telegram, Messages, Mail, ...).
  const shareNative = async () => {
    const f = file();
    try {
      if (f && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: "تصريح الروضة", text });
      else await navigator.share({ title: "تصريح الروضة", text });
      onClose();
    } catch { /* user cancelled */ }
  };

  // Fallback (browser cannot share files): website intents cannot attach files, so copy the image to the clipboard, open the app with the caption,
  // and tell the person to paste. Falls back to downloading the image when the clipboard is blocked.
  const viaApp = (url: string, sameTab = false) => {
    // Preferred: attach the image itself (works where the browser can share files, e.g. phones, Chrome/Edge on Windows).
    const f = file();
    if (f && typeof navigator.canShare === "function" && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f], title: "تصريح الروضة", text }).then(onClose, () => { /* cancelled */ });
      return;
    }
    const copying = blob && "ClipboardItem" in window
      ? navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(() => true, () => false)
      : Promise.resolve(false);
    if (sameTab) window.location.href = url; else window.open(url, "_blank", "noopener,noreferrer");
    copying.then(async (ok) => {
      const insecure = typeof window !== "undefined" && !window.isSecureContext;
      if (ok) setNote("تم نسخ صورة التصريح. الصقها (Ctrl+V) في المحادثة ثم أرسلها.");
      else if (qrUrl) {
        await downloadPermit(p, name, qrUrl);
        setNote(insecure
          ? "تم تنزيل صورة التصريح لأن المتصفح يمنع إرفاق الصور على اتصال غير آمن (http). أرفقها يدويًا من المعرض، أو افتح الموقع عبر https لتُرفق تلقائيًا."
          : "تم تنزيل صورة التصريح. أرفقها في المحادثة.");
      }
    });
  };

  const targets: { label: string; icon: React.ReactNode; color: string; run: () => void }[] = [
    { label: "واتساب", icon: <WhatsAppIcon className="h-6 w-6" />, color: "bg-[#25D366]", run: () => viaApp(`https://wa.me/?text=${enc}`) },
    { label: "تيليجرام", icon: <Send className="h-6 w-6" />, color: "bg-[#229ED9]", run: () => viaApp(`https://t.me/share/url?url=${encodeURIComponent(p.reference)}&text=${enc}`) },
    { label: "فيسبوك", icon: <FacebookIcon className="h-6 w-6" />, color: "bg-[#1877F2]", run: () => viaApp(`https://www.facebook.com/sharer/sharer.php?quote=${enc}&u=${encodeURIComponent(typeof location !== "undefined" ? location.origin : "")}`) },
    { label: "إكس", icon: <XIcon className="h-5 w-5" />, color: "bg-black", run: () => viaApp(`https://twitter.com/intent/tweet?text=${enc}`) },
    { label: "البريد", icon: <Mail className="h-6 w-6" />, color: "bg-slate-600", run: () => viaApp(`mailto:?subject=${encodeURIComponent("تصريح الروضة")}&body=${enc}`, true) },
    { label: "رسالة SMS", icon: <MessageSquare className="h-6 w-6" />, color: "bg-emerald-600", run: () => viaApp(`sms:?&body=${enc}`, true) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-5" onClick={onClose} role="dialog" aria-modal="true" aria-label="مشاركة التصريح">
      <div className="relative w-full max-w-sm rounded-t-2xl bg-card p-5 shadow-lg sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="إغلاق" className="absolute end-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted"><X className="h-5 w-5" /></button>
        <h2 className="text-base font-bold">مشاركة التصريح</h2>
        <p dir="auto" className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p>
        {canNative && (
          <button type="button" disabled={!blob} onClick={shareNative} className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-[hsl(var(--brand))] py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
            <Share2 className="h-4 w-4" aria-hidden /> مشاركة صورة التصريح
          </button>
        )}
        <div className="mt-5 grid grid-cols-3 gap-4">
          {targets.map((t) => (
            <button key={t.label} type="button" disabled={!blob} onClick={t.run} className="flex flex-col items-center gap-2 text-xs font-medium disabled:opacity-50">
              <span className={cn("grid h-12 w-12 place-items-center rounded-full text-white transition-transform hover:scale-105", t.color)}>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
        {note && <p role="status" className="mt-4 flex items-start gap-2 rounded-md bg-primary/10 p-2.5 text-xs text-primary"><Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{note}</p>}
      </div>
    </div>
  );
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
  const [shareOpen, setShareOpen] = useState(false);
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
      <div className="grid grid-cols-3 gap-2 border-t border-border p-3">
        <button type="button" onClick={() => setOpen(true)} className="rounded-md border border-border bg-card py-2.5 text-sm font-medium transition-colors hover:bg-muted">عرض البطاقة</button>
        <button type="button" disabled={!qr.data} onClick={() => downloadPermit(p, name, qr.data)} className="flex items-center justify-center gap-2 rounded-md border border-border bg-card py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">
          <Download className="h-4 w-4" aria-hidden /> تنزيل
        </button>
        <button type="button" onClick={() => setShareOpen(true)} className="flex items-center justify-center gap-2 rounded-md bg-[hsl(var(--brand))] py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90">
          <Share2 className="h-4 w-4" aria-hidden /> مشاركة
        </button>
      </div>
      {open && <CardDialog p={p} name={name} qrUrl={qr.data} onClose={() => setOpen(false)} />}
      {shareOpen && <ShareDialog p={p} name={name} qrUrl={qr.data} onClose={() => setShareOpen(false)} />}
    </article>
  );
}

export default function PermitsPage() {
  const { data = [], isLoading, isError, error, refetch, isFetching } = usePermits();
  const { data: accounts = [] } = useAccounts();
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="text-2xl font-bold">التصاريح</h1>
      {isLoading ? <p className="text-muted-foreground">جارٍ التحميل…</p> : isError ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <ErrorText error={error} />
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>
            {isFetching ? "جارٍ إعادة المحاولة…" : "إعادة المحاولة"}
          </Button>
        </div>
      ) : data.length === 0 ? <p className="text-muted-foreground">لا توجد تصاريح بعد. ستظهر هنا فور إتمام أي حجز.</p> : (
        // dir="ltr" on the scroller puts its scrollbar on the right; content stays RTL
        <div dir="ltr" className="max-h-[calc(100vh-9rem)] overflow-y-auto pe-2 [scrollbar-width:thin]">
          <div dir="rtl" className="space-y-4">{data.map((p) => <Ticket key={p.id} p={p} account={byId.get(p.account_id)} />)}</div>
        </div>
      )}
    </div>
  );
}
