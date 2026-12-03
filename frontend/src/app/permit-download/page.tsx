"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError, publicApi } from "@/lib/api";
import { buildPermitCardBlob, type PermitCardData } from "@/lib/permit-card";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { useLocale } from "@/lib/locale";

type PermitDownloadData = PermitCardData & {
  name: string;
  qr_base64: string;
};

function saveImage(blob: Blob, reference: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeReference = reference.replace(/[^A-Za-z0-9._-]/g, "-") || "booking";
  link.href = url;
  link.download = `permit-${safeReference}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function PermitDownloadPage() {
  const { t, locale } = useLocale();
  const [image, setImage] = useState<Blob | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [reference, setReference] = useState("");
  const [status, setStatus] = useState("جارٍ تجهيز صورة التصريح…");
  const autoDownloaded = useRef(false);

  useEffect(() => {
    let active = true;
    const token = new URLSearchParams(window.location.search).get("token");
    window.history.replaceState(null, "", window.location.pathname);
    if (!token) {
      setStatus("رابط التنزيل غير صالح أو انتهت صلاحيته.");
      return () => {
        active = false;
      };
    }

    publicApi<PermitDownloadData>(`/permits/download?token=${encodeURIComponent(token)}`)
      .then(async (permit) => {
        const card = await buildPermitCardBlob(
          permit,
          permit.name,
          `data:image/png;base64,${permit.qr_base64}`,
          locale,
          t,
        );
        if (!active) return;
        setReference(permit.reference);
        setImage(card);
        setImageUrl(URL.createObjectURL(card));
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStatus(
          error instanceof ApiError && error.status === 404
            ? "انتهت صلاحية رابط التنزيل أو لم يعد متاحًا."
            : "تعذّر تجهيز صورة التصريح. حاول فتح الرابط مجددًا.",
        );
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!image || !reference || autoDownloaded.current) return;
    autoDownloaded.current = true;
    saveImage(image, reference);
    setStatus("تم تجهيز صورة التصريح. إذا لم يبدأ التنزيل، استخدم الزر أدناه.");
  }, [image, reference]);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  return (
    <main className="min-h-screen bg-muted/40 px-4 py-10">
      <section className="mx-auto flex max-w-md flex-col items-center gap-5 rounded-xl border border-border bg-card p-6 text-center shadow-sm">
        <div className="flex w-full justify-end"><LocaleSwitcher /></div>
        <h1 className="text-xl font-bold">{t("تنزيل صورة التصريح")}</h1>
        <p role="status" className="text-sm text-muted-foreground">{t(status)}</p>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={t("صورة التصريح")} className="w-full rounded-md border border-border" />
        )}
        {image && (
          <Button type="button" onClick={() => saveImage(image, reference)}>
            {t("تنزيل صورة التصريح")}
          </Button>
        )}
      </section>
    </main>
  );
}
