"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/locale";

type CopyStatus = "idle" | "copied" | "failed";

export function CopyCodeButton({ code }: { code: string }) {
  const { t } = useLocale();
  const [status, setStatus] = useState<CopyStatus>("idle");

  useEffect(() => {
    setStatus("idle");
  }, [code]);

  function copyCode() {
    setStatus("idle");
    if (!navigator.clipboard?.writeText) {
      setStatus("failed");
      return;
    }
    void navigator.clipboard.writeText(code).then(
      () => setStatus("copied"),
      () => setStatus("failed"),
    );
  }

  return (
    <div className="space-y-1">
      <Button type="button" variant="outline" size="sm" disabled={!code} onClick={copyCode}>
        {status === "copied" ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        {t("نسخ الرمز")}
      </Button>
      {status === "copied" && <p role="status" className="text-xs text-primary">{t("تم نسخ الرمز إلى الحافظة.")}</p>}
      {status === "failed" && <p role="alert" className="text-xs text-destructive">{t("تعذّر النسخ. انسخ الرمز يدويًا من الحقل.")}</p>}
    </div>
  );
}
