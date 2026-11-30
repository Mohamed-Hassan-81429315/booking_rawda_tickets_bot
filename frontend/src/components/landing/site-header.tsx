"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { useAuth } from "@/store/auth";

const LINKS = [
  { href: "#features", label: "المزايا" },
  { href: "#how", label: "كيف تعمل" },
  { href: "#preview", label: "التصريح" },
  { href: "#faq", label: "الأسئلة الشائعة" },
  { href: "#contact", label: "تواصل" },
];

export function SiteHeader() {
  const token = useAuth((s) => s.token);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setMounted(true), []);
  const authed = mounted && !!token;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
        <Link href="/" className="flex items-center gap-2.5" aria-label={SITE.name}>
          <span aria-hidden className="grid h-9 w-9 place-items-center rounded-lg bg-[hsl(var(--brand))] text-lg font-bold text-[hsl(39_62%_55%)]">ح</span>
          <span className="leading-tight">
            <span className="block text-base font-bold">{SITE.name}</span>
            <span dir="ltr" className="block text-[11px] text-muted-foreground">{SITE.nameEn}</span>
          </span>
        </Link>

        <nav className="ms-6 hidden items-center gap-1 md:flex" aria-label="التنقل في الصفحة">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{l.label}</a>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle />
          {authed ? (
            <Button asChild size="sm"><Link href="/dashboard">لوحة التحكم</Link></Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/login">تسجيل الدخول</Link></Button>
              <Button asChild size="sm"><Link href="/register">ابدأ الآن</Link></Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" className="border-t border-border bg-background px-5 py-3 md:hidden" aria-label="القائمة">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 text-sm hover:bg-muted">{l.label}</a>
          ))}
          {!authed && <Link href="/login" className="block rounded-md px-3 py-3 text-sm hover:bg-muted">تسجيل الدخول</Link>}
        </nav>
      )}
    </header>
  );
}
