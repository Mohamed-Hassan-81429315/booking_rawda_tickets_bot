"use client";
import { CalendarSearch, LayoutDashboard, LogOut, QrCode, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DemoBanner } from "@/components/demo-banner";
import { ThemeToggle } from "@/components/theme-toggle";
import { useMe } from "@/hooks/use-api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/store/auth";

const NAV = [
  { href: "/dashboard", label: "المواعيد", icon: LayoutDashboard },
  { href: "/watches", label: "المراقبة", icon: CalendarSearch },
  { href: "/permits", label: "التصاريح", icon: QrCode },
  { href: "/accounts", label: "الحسابات", icon: UserRound },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { token, logout } = useAuth();
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const me = useMe();
  const greeting = me.data?.full_name ?? me.data?.email ?? "";

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted && !token) router.replace("/login");
  }, [mounted, token, router]);

  if (!mounted || !token) return null;

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-60 shrink-0 flex-col border-e border-border bg-card p-4 md:flex">
        <p className="px-2 text-lg font-bold text-primary">الروضة الشريفة</p>
        <p className="mb-6 truncate px-2 text-sm text-muted-foreground">{greeting}</p>
        <nav className="flex flex-1 flex-col gap-1" aria-label="التنقل الرئيسي">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm", path === href ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-between">
          <button onClick={logout} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
            <LogOut className="h-4 w-4" /> تسجيل الخروج
          </button>
          <ThemeToggle />
        </div>
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-2 md:hidden">
          <span className="font-bold text-primary">الروضة الشريفة</span>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button onClick={logout} aria-label="تسجيل الخروج" className="grid h-10 w-10 place-items-center rounded-md text-muted-foreground hover:bg-muted"><LogOut className="h-4 w-4" /></button>
          </div>
        </header>
        <DemoBanner />
        <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-border bg-card md:hidden" aria-label="التنقل الرئيسي">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
            className={cn("flex flex-col items-center gap-1 py-2.5 text-xs", path === href ? "font-semibold text-primary" : "text-muted-foreground")}>
            <Icon className="h-5 w-5" /> {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
