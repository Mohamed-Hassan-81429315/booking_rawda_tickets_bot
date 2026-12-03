"use client";

import { useLocale } from "@/lib/locale";

export function SkipLink() {
  const { t } = useLocale();
  return (
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">
      {t("تخطي إلى المحتوى")}
    </a>
  );
}
