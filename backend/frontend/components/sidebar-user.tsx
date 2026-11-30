"use client";

import { LogOut, Moon, Sun } from "lucide-react";

type Props = {
  name: string;
  email?: string;
  dark: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "؟";
  const first = parts[0][0] ?? "";
  const second = parts.length > 1 ? parts[1][0] : "";
  return (first + second).toUpperCase();
}

export function SidebarUser({ name, email, dark, onToggleTheme, onLogout }: Props) {
  return (
    <div className="mt-auto border-t border-border p-3">
      <div className="flex items-center gap-3 rounded-xl p-2">
        <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {initials(name)}
        </div>
        <div className="min-w-0 flex-1 text-right">
          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
          {email && (
            <p dir="ltr" className="truncate text-right text-xs text-muted-foreground">
              {email}
            </p>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={onLogout}
          className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-border text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" />
          تسجيل الخروج
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={dark ? "الوضع الفاتح" : "الوضع الداكن"}
          className="grid size-9 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>
    </div>
  );
}
