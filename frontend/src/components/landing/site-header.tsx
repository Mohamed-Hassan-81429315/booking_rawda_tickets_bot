"use client";
import { LayoutDashboard, LogOut, Menu, QrCode, CalendarSearch, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { useAuth } from "@/store/auth";

const PUBLIC_LINKS = [
  { href: "#features", label: "المزايا" },
  { href: "#how", label: "كيف تعمل" },
  { href: "#preview", label: "التصريح" },
  { href: "#faq", label: "الأسئلة الشائعة" },
  { href: "#contact", label: "تواصل" },
];

const APP_LINKS = [
  { href: "/dashboard", label: "المواعيد", icon: LayoutDashboard },
  { href: "/watches", label: "المراقبة", icon: CalendarSearch },
  { href: "/permits", label: "التصاريح", icon: QrCode },
  { href: "/accounts", label: "الحسابات", icon: UserRound },
];

export function SiteHeader() {
  const { token, logout } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setMounted(true), []);
  const authed = mounted && !!token;
  const closeMenu = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label={SITE.name}>
          <span aria-hidden className="grid h-10 w-10 place-items-center rounded-xl bg-[hsl(var(--brand))] text-lg font-bold text-[hsl(39_62%_55%)]">ح</span>
          <span className="leading-tight">
            <span className="block text-base font-bold">{SITE.name}</span>
            <span dir="ltr" className="block text-[11px] text-muted-foreground">{SITE.nameEn}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label={authed ? "التنقل الرئيسي" : "التنقل في الصفحة"}>
          {authed ? APP_LINKS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${path === href ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          )) : PUBLIC_LINKS.map((l) => (
            <a key={l.href} href={path === "/" ? l.href : `/${l.href}`} className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{l.label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {authed ? (
            <Button variant="ghost" size="icon" onClick={logout} aria-label="تسجيل الخروج">
              <LogOut className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/login">تسجيل الدخول</Link></Button>
              <Button asChild size="sm" className="hidden sm:inline-flex"><Link href="/register">ابدأ الآن</Link></Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" className="border-t border-border bg-card px-4 py-3 lg:hidden" aria-label="القائمة">
          {authed ? APP_LINKS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={closeMenu} aria-current={path === href ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-3 text-sm ${path === href ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          )) : PUBLIC_LINKS.map((l) => (
            <a key={l.href} href={path === "/" ? l.href : `/${l.href}`} onClick={closeMenu} className="block rounded-md px-3 py-3 text-sm hover:bg-muted">{l.label}</a>
          ))}
          {!authed ? (
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Button asChild variant="outline"><Link href="/login" onClick={closeMenu}>تسجيل الدخول</Link></Button>
              <Button asChild><Link href="/register" onClick={closeMenu}>ابدأ الآن</Link></Button>
            </div>
          ) : (
            <button type="button" onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-md border-t border-border px-3 py-3 pt-4 text-start text-sm text-muted-foreground hover:bg-muted">
              <LogOut className="h-4 w-4" aria-hidden />تسجيل الخروج
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
