"use client";
import { LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useLocale } from "@/lib/locale";

function initials(name: string) {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "؟";
  return ((w[0][0] ?? "") + (w[1]?.[0] ?? "")).toUpperCase();
}

export function SidebarUser({ name, email, onLogout }: { name: string; email?: string; onLogout: () => void }) {
  const { t } = useLocale();
  return (
    <div className="border-t border-border pt-3">
      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <div aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {initials(name)}
        </div>
        <div className="min-w-0 flex-1">
          <p dir="auto" className="truncate text-sm font-semibold leading-tight">{name || "—"}</p>
          {email && <p dir="ltr" className="truncate text-start text-xs text-muted-foreground">{email}</p>}
        </div>
      </div>
      <div className="mt-1 flex items-center justify-between">
        <button onClick={onLogout} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
          <LogOut className="h-4 w-4" /> {t("تسجيل الخروج")}
        </button>
        <ThemeToggle />
      </div>
    </div>
  );
}
