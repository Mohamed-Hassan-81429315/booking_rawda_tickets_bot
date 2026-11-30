export function BrandPanel({ title, text }: { title: string; text: string }) {
  return (
    <div className="relative hidden overflow-hidden text-white lg:flex lg:flex-col lg:justify-end lg:p-12" style={{ background: "hsl(var(--brand))" }}>
      {/* Scenery only (no logos or text) – cropped from the supplied artwork. Dimmed a little more in dark mode. */}
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-top bg-no-repeat dark:brightness-[.7]"
        style={{ backgroundImage: "url(/images/rawdah.jpg)" }}
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to top, hsl(var(--brand) / .96) 0%, hsl(var(--brand) / .84) 30%, hsl(var(--brand) / .22) 62%, hsl(var(--brand) / .06) 100%)",
        }}
      />
      <div className="relative max-w-sm">
        <span aria-hidden className="mb-5 block h-1 w-12 rounded-full" style={{ background: "hsl(39 62% 55%)" }} />
        <p className="mb-3 text-4xl font-bold leading-tight">{title}</p>
        <p className="leading-relaxed text-white/80">{text}</p>
      </div>
    </div>
  );
}
