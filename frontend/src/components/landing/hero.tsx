import { ArrowLeft, BellRing, KeyRound, QrCode } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { IMAGES } from "@/lib/site";

const CHIPS = [
  { icon: KeyRound, label: "تحقق آمن برمز OTP" },
  { icon: BellRing, label: "إشعارات فورية" },
  { icon: QrCode, label: "تصاريح QR جاهزة" },
];

export function Hero() {
  const h = IMAGES.hero;
  return (
    <section className="relative isolate overflow-hidden text-white" style={{ background: "hsl(var(--brand))" }}>
      <div aria-hidden className="absolute inset-0 -z-10 bg-cover bg-top opacity-40 dark:opacity-30" style={{ backgroundImage: "url(/images/rawdah.jpg)" }} />
      <div aria-hidden className="absolute inset-0 -z-10" style={{ backgroundImage: "linear-gradient(to left, hsl(var(--brand) / .97) 0%, hsl(var(--brand) / .9) 45%, hsl(var(--brand) / .55) 100%)" }} />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 lg:grid-cols-2 lg:py-20">
        <div className="animate-fade-up">
          <span aria-hidden className="mb-5 block h-1 w-12 rounded-full" style={{ background: "hsl(39 62% 55%)" }} />
          <p className="mb-3 text-sm font-medium text-[hsl(39_62%_72%)]">بوت ذكي لأتمتة حجز الروضة الشريفة</p>
          <h1 className="text-balance text-3xl font-bold leading-[1.35] sm:text-4xl lg:text-5xl">احجز موعدك في الروضة الشريفة دون متابعة يدوية</h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-white/80 sm:text-lg">
            تراقب المنصة مواعيد الروضة على مدار الساعة، وتنبّهك أو تحجز لك تلقائيًا فور توفر الإتاحة، ثم تحفظ لك التصريح ورمز QR في مكان واحد.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="default" className="h-12 bg-[hsl(39_62%_55%)] px-6 text-base text-[hsl(170_45%_10%)] hover:bg-[hsl(39_62%_62%)]">
              <Link href="/register">ابدأ الآن <ArrowLeft className="h-4 w-4" aria-hidden /></Link>
            </Button>
            <Button asChild variant="ghost" className="h-12 border border-white/30 px-6 text-base text-white hover:bg-white/10">
              <a href="#how">كيف تعمل المنصة؟</a>
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/85">
            {CHIPS.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2"><Icon className="h-4 w-4 text-[hsl(39_62%_65%)]" aria-hidden /> {label}</li>
            ))}
          </ul>
        </div>

        <figure className="animate-fade-up [animation-delay:120ms]">
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl shadow-black/40 ring-4 ring-[hsl(39_62%_55%/.35)]">
            <Image src={h.src} width={h.w} height={h.h} alt={h.alt} priority sizes="(min-width: 1024px) 560px, 100vw" className="h-auto w-full" />
          </div>
          <figcaption className="mt-3 text-center text-xs text-white/60">صورة توضيحية ببيانات تجريبية</figcaption>
        </figure>
      </div>
    </section>
  );
}
