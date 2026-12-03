import { Check, X } from "lucide-react";
import { STRENGTH, passwordChecks, strengthScore } from "@/lib/password";
import { cn } from "@/lib/utils";
import { useLocale } from "@/lib/locale";

export function PasswordMeter({ password }: { password: string }) {
  const { t } = useLocale();
  const score = strengthScore(password);
  return (
    <>
      <div className="flex gap-1 pt-1" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", score >= n ? STRENGTH[score].bar : "bg-muted")} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">{password ? `${t("القوة:")} ${t(STRENGTH[score].label)}` : t("اختر كلمة مرور يصعب تخمينها")}</p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1 text-xs">
        {passwordChecks(password).map((c) => (
          <li key={c.label} className={cn("flex items-center gap-1.5 transition-colors", c.ok ? "text-primary" : "text-muted-foreground")}>
            {c.ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 opacity-50" />} {t(c.label)}
          </li>
        ))}
      </ul>
    </>
  );
}
