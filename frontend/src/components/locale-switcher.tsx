"use client";

import { Globe2 } from "lucide-react";
import { LOCALES } from "@/lib/locale-config";
import { useLocale } from "@/lib/locale";

export function LocaleSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale, messages } = useLocale();

  return (
    <label className={`flex h-9 items-center gap-1.5 rounded-md border border-border px-2 text-sm text-muted-foreground ${className}`}>
      <Globe2 className="h-4 w-4 shrink-0" aria-hidden />
      <span className="sr-only">{messages.language}</span>
      <select
        value={locale}
        onChange={(event) => {
          const nextLocale = LOCALES.find(({ code }) => code === event.target.value)?.code;
          if (nextLocale) setLocale(nextLocale);
        }}
        aria-label={messages.language}
        className="max-w-[5rem] cursor-pointer bg-transparent text-foreground outline-none sm:max-w-[8rem]"
      >
        {LOCALES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select>
    </label>
  );
}
