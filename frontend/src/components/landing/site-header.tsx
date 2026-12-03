"use client";
import { Globe2, LayoutDashboard, LogOut, Menu, QrCode, CalendarSearch, UserRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { LOCALES, useLocale } from "@/lib/locale";
import { useAuth } from "@/store/auth";

export function SiteHeader() {
  const { token, logout } = useAuth();
  const { locale, setLocale, messages } = useLocale();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setMounted(true), []);
  const authed = mounted && !!token;
  const closeMenu = () => setOpen(false);
  const publicLinks = [
    { href: "/", label: messages.home, isPage: true },
    { href: "#features", label: messages.services },
    { href: "#how", label: messages.how },
    { href: "/login", label: messages.availability, isPage: true },
    { href: "#contact", label: messages.contact },
  ];
  const appLinks = [
    { href: "/dashboard", label: messages.availability, icon: LayoutDashboard },
    { href: "/watches", label: messages.monitoring, icon: CalendarSearch },
    { href: "/permits", label: messages.permits, icon: QrCode },
    { href: "/accounts", label: messages.accounts, icon: UserRound },
  ];
  const linkHref = (href: string, isPage = false) => isPage ? href : path === "/" ? href : `/${href}`;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label={SITE.name}>
          <Image src="/logo.png" alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
          <span className="leading-tight">
            <span className="block text-base font-bold">{SITE.name}</span>
            <span dir="ltr" className="block text-[11px] text-muted-foreground">{SITE.nameEn}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label={messages.menu}>
          {authed ? appLinks.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${path === href ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          )) : publicLinks.map((l) => (
            <a key={l.href} href={linkHref(l.href, l.isPage)} aria-current={l.isPage && path === l.href ? "page" : undefined} className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{l.label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <label className="flex h-9 items-center gap-1.5 rounded-md border border-border px-2 text-sm text-muted-foreground">
            <Globe2 className="h-4 w-4 shrink-0" aria-hidden />
            <span className="sr-only">{messages.language}</span>
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value as typeof locale)}
              aria-label={messages.language}
              className="max-w-[8rem] cursor-pointer bg-transparent text-foreground outline-none"
            >
              {LOCALES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          <ThemeToggle />
          {authed ? (
            <Button variant="ghost" size="icon" onClick={logout} aria-label="تسجيل الخروج">
              <LogOut className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/login">{messages.login}</Link></Button>
              <Button asChild size="sm" className="hidden sm:inline-flex"><Link href="/register">{messages.register}</Link></Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "إغلاق القائمة" : messages.menu}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" className="border-t border-border bg-card px-4 py-3 lg:hidden" aria-label={messages.menu}>
          {authed ? appLinks.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={closeMenu} aria-current={path === href ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-3 text-sm ${path === href ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          )) : publicLinks.map((l) => (
            <a key={l.href} href={linkHref(l.href, l.isPage)} onClick={closeMenu} className="block rounded-md px-3 py-3 text-sm hover:bg-muted">{l.label}</a>
          ))}
          {!authed ? (
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Button asChild variant="outline"><Link href="/login" onClick={closeMenu}>{messages.login}</Link></Button>
              <Button asChild><Link href="/register" onClick={closeMenu}>{messages.register}</Link></Button>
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
