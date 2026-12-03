"use client";
import { Check, Copy, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { generatePassword } from "@/lib/password";
import { useLocale } from "@/lib/locale";

export function GenerateButton({ onGenerate }: { onGenerate: (password: string) => void }) {
  const { t } = useLocale();
  return (
    <Button type="button" variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-primary" onClick={() => onGenerate(generatePassword(16))}>
      <Sparkles className="h-3.5 w-3.5" /> {t("توليد كلمة مرور قوية")}
    </Button>
  );
}

export function GeneratedNote({ value }: { value: string }) {
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-2 text-xs">
      <span className="text-muted-foreground">{t("احفظ كلمة المرور في مكان آمن قبل المتابعة.")}</span>
      <Button type="button" variant="outline" size="sm" className="h-7 shrink-0 px-2" onClick={copy}>
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? t("تم النسخ") : t("نسخ")}
      </Button>
    </div>
  );
}
