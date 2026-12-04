"use client";
import { Info, LayoutDashboard, LogOut, Menu, QrCode, CalendarSearch, UserRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { NotificationsMenu } from "@/components/notifications-panel";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/locale";
import { useAuth } from "@/store/auth";

export function SiteHeader() {
  const { token, logout } = useAuth();
  const { messages, locale, t } = useLocale();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setMounted(true), []);
  const authed = mounted && !!token;
  const closeMenu = () => setOpen(false);
  const localizedHref = (href: string) => href.startsWith("#")
    ? `/${locale}${href}`
    : `/${locale}${href === "/" ? "" : href}`;
  const publicLinks = [
    { href: "/", label: messages.home, isPage: true },
    { href: "#features", label: messages.services },
    { href: "#how", label: messages.how },
    { href: "/about", label: t("من نحن"), isPage: true },
    { href: "/login", label: messages.availability, isPage: true },
  ];
  const appLinks = [
    { href: "/dashboard", label: messages.availability, icon: LayoutDashboard },
    { href: "/watches", label: messages.monitoring, icon: CalendarSearch },
    { href: "/permits", label: messages.permits, icon: QrCode },
    { href: "/accounts", label: messages.accounts, icon: UserRound },
    { href: "/about", label: t("من نحن"), icon: Info },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <Link href={`/${locale}`} className="flex items-center gap-2.5" aria-label={messages.siteName}>
          <Image src="/logo.png" alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" unoptimized />
          <span className="text-base font-bold leading-tight">{messages.siteName}</span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label={messages.menu}>
          {authed ? appLinks.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={localizedHref(href)} aria-current={path === localizedHref(href) ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${path === localizedHref(href) ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          )) : publicLinks.map((l) => (
            <Link key={l.href} href={localizedHref(l.href)} aria-current={l.isPage && path === localizedHref(l.href) ? "page" : undefined} className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{l.label}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <LocaleSwitcher />
          <ThemeToggle />
          {authed ? (
            <>
              <NotificationsMenu />
              <Button variant="ghost" size="icon" onClick={logout} aria-label={t("تسجيل الخروج")}>
                <LogOut className="h-4 w-4" aria-hidden />
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href={localizedHref("/login")}>{messages.login}</Link></Button>
              <Button asChild size="sm" className="hidden sm:inline-flex"><Link href={localizedHref("/register")}>{messages.register}</Link></Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? t("إغلاق القائمة") : messages.menu}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" className="border-t border-border bg-card px-4 py-3 lg:hidden" aria-label={messages.menu}>
          {authed ? appLinks.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={localizedHref(href)} onClick={closeMenu} aria-current={path === localizedHref(href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-3 text-sm ${path === localizedHref(href) ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          )) : publicLinks.map((l) => (
            <Link key={l.href} href={localizedHref(l.href)} onClick={closeMenu} className="block rounded-md px-3 py-3 text-sm hover:bg-muted">{l.label}</Link>
          ))}
          {!authed ? (
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Button asChild variant="outline"><Link href={localizedHref("/login")} onClick={closeMenu}>{messages.login}</Link></Button>
              <Button asChild><Link href={localizedHref("/register")} onClick={closeMenu}>{messages.register}</Link></Button>
            </div>
          ) : (
            <button type="button" onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-md border-t border-border px-3 py-3 pt-4 text-start text-sm text-muted-foreground hover:bg-muted">
              <LogOut className="h-4 w-4" aria-hidden />{t("تسجيل الخروج")}
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
