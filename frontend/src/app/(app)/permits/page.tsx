"use client";
import { Check, Download, Mail, MessageSquare, Send, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { useAccounts, usePermits, useQrBlob } from "@/hooks/use-api";
import { buildPermitCardBlob } from "@/lib/permit-card";
import type { Account, Permit } from "@/lib/types";
import { PERIOD_AR, cn, shortDate } from "@/lib/utils";
import { useLocale } from "@/lib/locale";

function permitText(p: Permit, name: string, locale: string, t: (source: string) => string) {
  return `${t("هذا هو تصريح")} ${name} ${t("يوم")} ${shortDate(p.slot_date, locale)} ${t(PERIOD_AR[p.slot_period] ?? p.slot_period)} ${t("لعدد")} ${p.visitors.toLocaleString(locale)} ${t("زائر")}`;
}

async function downloadPermit(p: Permit, name: string, qrUrl: string | undefined, locale: string, t: (source: string) => string) {
  if (!qrUrl) return;
  let href = qrUrl, revoke = false;
  try {
    href = URL.createObjectURL(await buildPermitCardBlob(p, name, qrUrl, locale, t));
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
  const { t, locale } = useLocale();
  const [note, setNote] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  const canNative = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const text = permitText(p, name, locale, t);
  const enc = encodeURIComponent(text);

  useEffect(() => {
    let alive = true;
    if (qrUrl) buildPermitCardBlob(p, name, qrUrl, locale, t).then((b) => alive && setBlob(b)).catch(() => {});
    return () => { alive = false; };
  }, [p, name, qrUrl, locale, t]);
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
      if (f && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: t("تصريح الروضة"), text });
      else await navigator.share({ title: t("تصريح الروضة"), text });
      onClose();
    } catch { /* user cancelled */ }
  };

  // Fallback (browser cannot share files): website intents cannot attach files, so copy the image to the clipboard, open the app with the caption,
  // and tell the person to paste. Falls back to downloading the image when the clipboard is blocked.
  const viaApp = (url: string, sameTab = false) => {
    // Preferred: attach the image itself (works where the browser can share files, e.g. phones, Chrome/Edge on Windows).
    const f = file();
    if (f && typeof navigator.canShare === "function" && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f], title: t("تصريح الروضة"), text }).then(onClose, () => { /* cancelled */ });
      return;
    }
    const copying = blob && "ClipboardItem" in window
      ? navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(() => true, () => false)
      : Promise.resolve(false);
    if (sameTab) window.location.href = url; else window.open(url, "_blank", "noopener,noreferrer");
    copying.then(async (ok) => {
      const insecure = typeof window !== "undefined" && !window.isSecureContext;
      if (ok) setNote(t("تم نسخ صورة التصريح. الصقها (Ctrl+V) في المحادثة ثم أرسلها."));
      else if (qrUrl) {
        await downloadPermit(p, name, qrUrl, locale, t);
        setNote(insecure
          ? t("تم تنزيل صورة التصريح لأن المتصفح يمنع إرفاق الصور على اتصال غير آمن (http). أرفقها يدويًا من المعرض، أو افتح الموقع عبر https لتُرفق تلقائيًا.")
          : t("تم تنزيل صورة التصريح. أرفقها في المحادثة."));
      }
    });
  };

  const targets: { label: string; icon: React.ReactNode; color: string; run: () => void }[] = [
    { label: "واتساب", icon: <WhatsAppIcon className="h-6 w-6" />, color: "bg-[#25D366]", run: () => viaApp(`https://wa.me/?text=${enc}`) },
    { label: "تيليجرام", icon: <Send className="h-6 w-6" />, color: "bg-[#229ED9]", run: () => viaApp(`https://t.me/share/url?url=${encodeURIComponent(p.reference)}&text=${enc}`) },
    { label: "فيسبوك", icon: <FacebookIcon className="h-6 w-6" />, color: "bg-[#1877F2]", run: () => viaApp(`https://www.facebook.com/sharer/sharer.php?quote=${enc}&u=${encodeURIComponent(typeof location !== "undefined" ? location.origin : "")}`) },
    { label: "إكس", icon: <XIcon className="h-5 w-5" />, color: "bg-black", run: () => viaApp(`https://twitter.com/intent/tweet?text=${enc}`) },
    { label: "البريد", icon: <Mail className="h-6 w-6" />, color: "bg-slate-600", run: () => viaApp(`mailto:?subject=${encodeURIComponent(t("تصريح الروضة"))}&body=${enc}`, true) },
    { label: "رسالة SMS", icon: <MessageSquare className="h-6 w-6" />, color: "bg-emerald-600", run: () => viaApp(`sms:?&body=${enc}`, true) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-5" onClick={onClose} role="dialog" aria-modal="true" aria-label={t("مشاركة التصريح")}>
      <div className="relative w-full max-w-sm rounded-t-2xl bg-card p-5 shadow-lg sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label={t("إغلاق")} className="absolute end-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted"><X className="h-5 w-5" /></button>
        <h2 className="text-base font-bold">{t("مشاركة التصريح")}</h2>
        <p dir="auto" className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p>
        {canNative && (
          <button type="button" disabled={!blob} onClick={shareNative} className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-[hsl(var(--brand))] py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
            <Share2 className="h-4 w-4" aria-hidden /> {t("مشاركة صورة التصريح")}
          </button>
        )}
        <div className="mt-5 grid grid-cols-3 gap-4">
          {targets.map((target) => (
            <button key={target.label} type="button" disabled={!blob} onClick={target.run} className="flex flex-col items-center gap-2 text-xs font-medium disabled:opacity-50">
              <span className={cn("grid h-12 w-12 place-items-center rounded-full text-white transition-transform hover:scale-105", target.color)}>{target.icon}</span>
              {t(target.label)}
            </button>
          ))}
        </div>
        {note && <p role="status" className="mt-4 flex items-start gap-2 rounded-md bg-primary/10 p-2.5 text-xs text-primary"><Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{note}</p>}
      </div>
    </div>
  );
}

function CardDialog({ p, name, qrUrl, onClose }: { p: Permit; name: string; qrUrl?: string; onClose: () => void }) {
  const { t, locale } = useLocale();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={onClose} role="dialog" aria-modal="true" aria-label={t("بطاقة التصريح")}>
      <div className="relative w-full max-w-sm rounded-xl bg-card p-6 text-center shadow-lg" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label={t("إغلاق")} className="absolute end-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted"><X className="h-5 w-5" /></button>
        <h2 dir="auto" className="text-xl font-bold uppercase tracking-wide">{name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {shortDate(p.slot_date, locale)} · {t(PERIOD_AR[p.slot_period] ?? p.slot_period)} · {p.visitors.toLocaleString(locale)} {t("زائر")}
        </p>
        {qrUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrUrl} alt={`${t("رمز QR للتصريح")} ${p.reference}`} className="mx-auto mt-4 h-60 w-60 rounded-lg bg-white p-3" />
        ) : <p className="mt-6 text-sm text-muted-foreground">{t("لا يوجد رمز")}</p>}
        <p dir="ltr" className="mt-3 font-mono text-sm text-muted-foreground">{p.reference}</p>
      </div>
    </div>
  );
}

function Ticket({ p, account, spotlight = false }: { p: Permit; account?: Account; spotlight?: boolean }) {
  const { t, locale } = useLocale();
  const qr = useQrBlob(p.id, p.has_qr);
  const [open, setOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const ok = p.status === "confirmed";
  const name = account?.label ?? "—";
  useEffect(() => {
    if (spotlight) setOpen(true);
  }, [spotlight]);
  return (
    <article
      id={`permit-card-${p.id}`}
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all duration-500",
        spotlight && "ring-4 ring-primary shadow-[0_0_30px_rgba(20,64,58,0.45)]",
      )}
    >
      {spotlight && (
        <p className="bg-primary/10 px-4 py-2 text-center text-xs font-semibold text-primary">
          {t("التصريح المرتبط بالإشعار")}
        </p>
      )}
      <div className="flex items-start gap-4 p-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h2 dir="auto" className="truncate text-base font-bold uppercase tracking-wide">{name}</h2>
            <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium", ok ? "bg-primary/10 text-primary" : "bg-accent text-accent-foreground")}>
              {ok ? t("تصريح نشط") : t("يحتاج مراجعة")}
            </span>
          </div>
          {account?.identifier && <p dir="ltr" className="truncate text-start text-xs text-muted-foreground">{account.identifier}</p>}
          <p className="text-xs text-muted-foreground">{t("التاريخ:")} {shortDate(p.slot_date, locale)}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {t("وقت الحضور:")}
            <span className="rounded-md bg-rose-100 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">{t(PERIOD_AR[p.slot_period] ?? p.slot_period)}</span>
            <span>· {p.visitors.toLocaleString(locale)} {t("زائر")}</span>
          </p>
          {!ok && <p className="text-xs text-destructive">{t("لم نتمكن من قراءة رمز QR تلقائيًا. تحقق من التصريح داخل نسك.")}</p>}
        </div>
        <div className="flex w-24 shrink-0 flex-col items-center gap-1.5">
          {qr.data ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr.data} alt={`${t("رمز QR للتصريح")} ${p.reference}`} className="h-24 w-24 rounded-md border border-border bg-white p-1" />
          ) : (
            <div className="grid h-24 w-24 place-items-center rounded-md border border-dashed border-border text-center text-[11px] text-muted-foreground">{p.has_qr ? t("جارٍ التحميل…") : t("لا يوجد رمز")}</div>
          )}
          <p dir="ltr" className="max-w-full truncate font-mono text-[11px] text-muted-foreground">{p.reference}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 border-t border-border p-3">
        <button type="button" onClick={() => setOpen(true)} className="rounded-md border border-border bg-card py-2.5 text-sm font-medium transition-colors hover:bg-muted">{t("عرض البطاقة")}</button>
        <button type="button" disabled={!qr.data} onClick={() => downloadPermit(p, name, qr.data, locale, t)} className="flex items-center justify-center gap-2 rounded-md border border-border bg-card py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">
          <Download className="h-4 w-4" aria-hidden /> {t("تنزيل")}
        </button>
        <button type="button" onClick={() => setShareOpen(true)} className="flex items-center justify-center gap-2 rounded-md bg-[hsl(var(--brand))] py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90">
          <Share2 className="h-4 w-4" aria-hidden /> {t("مشاركة")}
        </button>
      </div>
      {open && <CardDialog p={p} name={name} qrUrl={qr.data} onClose={() => setOpen(false)} />}
      {shareOpen && <ShareDialog p={p} name={name} qrUrl={qr.data} onClose={() => setShareOpen(false)} />}
    </article>
  );
}

export default function PermitsPage() {
  const { t } = useLocale();
  const { data = [], isLoading, isError, error, refetch, isFetching } = usePermits();
  const { data: accounts = [] } = useAccounts();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusReference = searchParams.get("focus");
  const [spotlightPermitId, setSpotlightPermitId] = useState<number | null>(null);
  const openedFocusReference = useRef<string | null>(null);
  const byId = new Map(accounts.map((a) => [a.id, a]));

  useEffect(() => {
    if (!focusReference) {
      openedFocusReference.current = null;
      return;
    }
    if (isLoading || isError || openedFocusReference.current === focusReference) return;
    const permit = data.find((candidate) => candidate.reference === focusReference);
    if (!permit) return;

    openedFocusReference.current = focusReference;
    setSpotlightPermitId(permit.id);
    document.getElementById(`permit-card-${permit.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

    const params = new URLSearchParams(searchParams.toString());
    params.delete("focus");
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [data, focusReference, isError, isLoading, pathname, router, searchParams]);

  useEffect(() => {
    if (spotlightPermitId === null) return;
    const timer = window.setTimeout(() => setSpotlightPermitId(null), 5000);
    return () => window.clearTimeout(timer);
  }, [spotlightPermitId]);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="text-2xl font-bold">{t("التصاريح")}</h1>
      {isLoading ? <p className="text-muted-foreground">{t("جارٍ التحميل…")}</p> : isError ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <ErrorText error={error} />
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>
            {isFetching ? t("جارٍ إعادة المحاولة…") : t("إعادة المحاولة")}
          </Button>
        </div>
      ) : data.length === 0 ? <p className="text-muted-foreground">{t("لا توجد تصاريح بعد. ستظهر هنا فور إتمام أي حجز.")}</p> : (
        // dir="ltr" on the scroller puts its scrollbar on the right; content stays RTL
        <div dir="ltr" className="max-h-[calc(100vh-9rem)] overflow-y-auto pe-2 [scrollbar-width:thin]">
          <div dir="rtl" className="space-y-4">
            {data.map((p) => <Ticket key={p.id} p={p} account={byId.get(p.account_id)} spotlight={spotlightPermitId === p.id} />)}
          </div>
        </div>
      )}
    </div>
  );
}
