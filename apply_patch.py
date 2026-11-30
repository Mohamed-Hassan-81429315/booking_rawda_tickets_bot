import pathlib, sys
root = pathlib.Path("frontend/src") if pathlib.Path("frontend/src").exists() else pathlib.Path("src")
if not (root / "app/(app)/layout.tsx").exists():
    sys.exit(f"ERROR: {root.resolve()}/app/(app)/layout.tsx not found. Run this from the folder that contains frontend/ (e.g. ~/nusuk-rawdah).")
print("Using", root.resolve())

def sub(path, pairs):
    p = root / path
    s = p.read_text()
    for old, new in pairs:
        if new and new in s:
            continue  # already applied
        if not new and old not in s:
            continue
        assert old in s, f"{path}: anchor not found:\n{old[:80]}"
        s = s.replace(old, new, 1)
    p.write_text(s)
    print("  updated", path)

# 1) new sidebar user block
(root / "components/sidebar-user.tsx").write_text('''"use client";
import { LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

function initials(name: string) {
  const w = name.trim().split(/\\s+/).filter(Boolean);
  if (!w.length) return "؟";
  return ((w[0][0] ?? "") + (w[1]?.[0] ?? "")).toUpperCase();
}

export function SidebarUser({ name, email, onLogout }: { name: string; email?: string; onLogout: () => void }) {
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
          <LogOut className="h-4 w-4" /> تسجيل الخروج
        </button>
        <ThemeToggle />
      </div>
    </div>
  );
}
''')

# 2) layout: sticky full-height sidebar + user block at the bottom
sub("app/(app)/layout.tsx", [
 ('import { ThemeToggle } from "@/components/theme-toggle";',
  'import { SidebarUser } from "@/components/sidebar-user";\nimport { ThemeToggle } from "@/components/theme-toggle";'),
 ('const greeting = me.data?.full_name ?? me.data?.email ?? "";',
  'const name = me.data?.full_name ?? me.data?.email?.split("@")[0] ?? "";'),
 ('bg-card p-4 md:flex">', 'bg-card p-4 md:sticky md:top-0 md:flex md:h-screen">'),
 ('<p className="mb-6 truncate px-2 text-sm text-muted-foreground">{greeting}</p>\n', ''),
 ('<p className="px-2 text-lg font-bold text-primary">الروضة الشريفة</p>',
  '<p className="mb-6 px-2 text-lg font-bold text-primary">الروضة الشريفة</p>'),
 ('''        <div className="flex items-center justify-between">
          <button onClick={logout} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
            <LogOut className="h-4 w-4" /> تسجيل الخروج
          </button>
          <ThemeToggle />
        </div>
      </aside>''',
  '''        <SidebarUser name={name} email={me.data?.email} onLogout={logout} />
      </aside>'''),
 ('<div className="flex-1">\n        <header', '<div className="min-w-0 flex-1">\n        <header'),
])

# 3) permits: fixed title, only the ticket list scrolls (scrollbar on the left in RTL)
sub("app/(app)/permits/page.tsx", [
 ('<div className="mx-auto max-w-xl space-y-5">\n      <h1 className="text-2xl font-bold">التصاريح</h1>',
  '<div className="mx-auto flex max-w-xl flex-col gap-5 md:h-[calc(100dvh-4rem)]">\n      <h1 className="shrink-0 text-2xl font-bold">التصاريح</h1>'),
 ('<div className="space-y-4">{data.map(',
  '<div dir="rtl" className="thin-scroll space-y-4 md:min-h-0 md:flex-1 md:overflow-y-auto md:py-1 md:pl-3 md:pr-1">{data.map('),
])

# 4) slim scrollbar css
sub("app/globals.css", [
 ('@layer utilities {\n',
  '''@layer utilities {
  .thin-scroll { scrollbar-width: thin; scrollbar-color: hsl(var(--muted-foreground) / .4) transparent; }
  .thin-scroll::-webkit-scrollbar { width: 8px; }
  .thin-scroll::-webkit-scrollbar-track { background: transparent; }
  .thin-scroll::-webkit-scrollbar-thumb { background: hsl(var(--muted-foreground) / .35); border-radius: 9999px; border: 2px solid transparent; background-clip: content-box; }
  .thin-scroll::-webkit-scrollbar-thumb:hover { background: hsl(var(--muted-foreground) / .6); background-clip: content-box; }
'''),
])
print("patched OK")
