"use client";

import { useLocale } from "@/lib/locale";

export const ErrorText = ({ error }: { error: unknown }) => {
  const { t } = useLocale();
  return error ? <p role="alert" className="text-sm text-destructive">{t(error instanceof Error ? error.message : "حدث خطأ غير متوقع")}</p> : null;
};
