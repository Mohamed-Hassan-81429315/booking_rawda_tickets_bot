"use client";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePermits, useQrBlob } from "@/hooks/use-api";
import type { Permit } from "@/lib/types";
import { PERIOD_AR, fmtDate } from "@/lib/utils";

function Ticket({ p }: { p: Permit }) {
  const qr = useQrBlob(p.id, p.has_qr);
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card sm:flex-row">
      <div className="flex-1 space-y-2 p-5">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{fmtDate(p.slot_date)}</h2>
          <Badge tone={p.status === "confirmed" ? "good" : "warn"}>{p.status === "confirmed" ? "مؤكد" : "يحتاج مراجعة"}</Badge>
          {p.source !== "official" && <Badge tone="warn">تجريبي</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">{PERIOD_AR[p.slot_period] ?? p.slot_period} · {p.visitors} زائر</p>
        <p dir="ltr" className="text-start font-mono text-sm">{p.reference}</p>
        {p.source !== "official" && <p className="text-sm text-accent-foreground">تصريح تجريبي للعرض فقط، وليس صادرًا من نسك ولا يصلح للدخول.</p>}
        {p.status !== "confirmed" && <p className="text-sm text-destructive">لم نتمكن من قراءة رمز QR تلقائيًا. تحقق من التصريح داخل نسك.</p>}
      </div>
      <div className="flex items-center justify-center gap-3 border-t border-dashed border-border bg-muted/50 p-5 sm:w-56 sm:flex-col sm:border-s sm:border-t-0">
        {qr.data ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.data} alt={`رمز QR للتصريح ${p.reference}`} className="h-36 w-36 rounded-md bg-white p-2" />
            <Button asChild variant="outline" size="sm"><a href={qr.data} download={`permit-${p.reference}.png`}><Download className="h-4 w-4" /> حفظ الصورة</a></Button>
          </>
        ) : <p className="text-sm text-muted-foreground">{p.has_qr ? "جارٍ تحميل الرمز…" : "لا يوجد رمز"}</p>}
      </div>
    </article>
  );
}

export default function PermitsPage() {
  const { data = [], isLoading } = usePermits();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">التصاريح</h1>
      {isLoading ? <p className="text-muted-foreground">جارٍ التحميل…</p> : data.length === 0 ? <p className="text-muted-foreground">لا توجد تصاريح بعد. ستظهر هنا فور إتمام أي حجز.</p> : (
        <div className="space-y-4">{data.map((p) => <Ticket key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}
