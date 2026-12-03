"use client";
import { CheckCircle2, ChevronDown, Mail, MessageCircle, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FAQ, FEATURES, SECURITY, STEPS } from "@/lib/landing-content";
import { IMAGES, SITE } from "@/lib/site";
import { useLocale } from "@/lib/locale";

function Heading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-balance text-2xl font-bold leading-snug sm:text-3xl">{title}</h2>
      {text && <p className="mt-3 leading-8 text-muted-foreground">{text}</p>}
    </div>
  );
}

export function Features() {
  const { t } = useLocale();
  return (
    <section id="features" className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
      <Heading eyebrow={t("المزايا")} title={t("كل ما تحتاجه لزيارة أيسر للروضة الشريفة")} text={t("أدوات واضحة تختصر عليك متابعة المواعيد وتنظّم تصاريحك من البداية إلى النهاية.")} />
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="rounded-xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
            <span className="grid h-11 w-11 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
            <h3 className="mt-4 text-lg font-semibold">{t(title)}</h3>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">{t(text)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Showcase() {
  const b = IMAGES.banner;
  const { t } = useLocale();
  return (
    <section aria-label={t("نظرة عامة على المنصة")} className="mx-auto max-w-6xl px-5 pb-16 sm:pb-20">
      <figure>
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
          <Image src={b.src} width={b.w} height={b.h} alt={t(b.alt)} sizes="(min-width: 1152px) 1104px, 100vw" className="h-auto w-full" />
        </div>
        <figcaption className="mt-3 text-center text-xs text-muted-foreground">{t("صورة توضيحية ببيانات تجريبية")}</figcaption>
      </figure>
    </section>
  );
}

export function HowItWorks() {
  const { t, locale } = useLocale();
  return (
    <section id="how" className="border-y border-border bg-muted/50">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <Heading eyebrow={t("كيف تعمل")} title={t("خمس خطوات من إضافة الحساب إلى استلام التصريح")} />
        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative rounded-xl border border-border bg-card p-5 text-center shadow-sm">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-[hsl(var(--brand))] text-base font-bold text-[hsl(39_62%_65%)]">{(i + 1).toLocaleString(locale)}</span>
              <h3 className="mt-3 font-semibold">{t(s.title)}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{t(s.text)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function PermitPreview() {
  const p = IMAGES.permit;
  const { t } = useLocale();
  return (
    <section id="preview" className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:py-20 lg:grid-cols-2">
      <div>
        <p className="text-sm font-semibold text-primary">{t("التصريح")}</p>
        <h2 className="mt-2 text-balance text-2xl font-bold leading-snug sm:text-3xl">{t("تصريحك ورمز QR في شاشة واحدة واضحة")}</h2>
        <p className="mt-4 leading-8 text-muted-foreground">{t("بعد إتمام الحجز يظهر رقم التصريح وموعد الزيارة ورمز QR، مع إمكانية عرض البطاقة أو مشاركتها أو حفظ الصورة للاستخدام لاحقًا.")}</p>
        <ul className="mt-6 space-y-3 text-sm">
          {["رقم التصريح وموعد الزيارة بوضوح", "رمز QR جاهز للعرض عند الدخول", "مشاركة التصريح أو حفظه صورةً", "تنبيه عند الحاجة إلى مراجعة التصريح"].map((text) => (
            <li key={text} className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden /> {t(text)}</li>
          ))}
        </ul>
      </div>
      <figure>
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xl">
          <div aria-hidden className="flex items-center gap-1.5 border-b border-border bg-muted px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          </div>
          <Image src={p.src} width={p.w} height={p.h} alt={t(p.alt)} sizes="(min-width: 1024px) 560px, 100vw" className="h-auto w-full" />
        </div>
        <figcaption className="mt-3 text-center text-xs text-muted-foreground">{t("صورة توضيحية ببيانات تجريبية")}</figcaption>
      </figure>
    </section>
  );
}

export function Security() {
  const { t } = useLocale();
  return (
    <section id="security" className="bg-[hsl(var(--brand))] text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:py-20 lg:grid-cols-[1fr_1.4fr] lg:items-center">
        <div>
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10"><ShieldCheck className="h-6 w-6 text-[hsl(39_62%_65%)]" aria-hidden /></span>
          <h2 className="mt-4 text-balance text-2xl font-bold leading-snug sm:text-3xl">{t("حماية بياناتك أولوية في كل خطوة")}</h2>
          <p className="mt-3 leading-8 text-white/75">{t("صُمّمت المنصة بحيث يبقى التحكم بيدك، ولا تُحفظ إلا أقل البيانات اللازمة لعملها.")}</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {SECURITY.map((text) => (
            <li key={text} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm leading-7">
              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[hsl(39_62%_65%)]" aria-hidden /> {t(text)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Faq() {
  const { t } = useLocale();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: t(f.q), acceptedAnswer: { "@type": "Answer", text: t(f.a) } })),
  };
  return (
    <section id="faq" className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
      <Heading eyebrow={t("الأسئلة الشائعة")} title={t("إجابات سريعة عن أكثر ما يُسأل عنه")} />
      <div className="mt-10 divide-y divide-border rounded-xl border border-border bg-card">
        {FAQ.map((f) => (
          <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
              {t(f.q)}
              <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="mt-3 text-sm leading-8 text-muted-foreground">{t(f.a)}</p>
          </details>
        ))}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </section>
  );
}

export function Contact() {
  const { t } = useLocale();
  const wa = SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(t("مرحبًا، لدي استفسار عن منصة حجز الروضة"))}` : "";
  return (
    <section id="contact" className="px-5 pb-16 sm:pb-20">
      <div className="mx-auto max-w-4xl rounded-2xl border border-border bg-card p-8 text-center shadow-sm sm:p-12">
        <h2 className="text-balance text-2xl font-bold leading-snug sm:text-3xl">{t("جاهز لتبدأ بحجز أكثر راحة؟")}</h2>
        <p className="mx-auto mt-3 max-w-xl leading-8 text-muted-foreground">{t("أنشئ حسابك وأضف حساب نسك وفعّل أول مراقبة خلال دقائق. وإن كان لديك سؤال فنحن هنا.")}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild className="h-11 px-6"><Link href="/register">{t("إنشاء حساب")}</Link></Button>
          <Button asChild variant="outline" className="h-11 px-6"><Link href="/login">{t("تسجيل الدخول")}</Link></Button>
        </div>
        {(wa || SITE.email) && (
          <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-foreground"><MessageCircle className="h-4 w-4" aria-hidden /> {t("واتساب")}</a>}
            {SITE.email && <a href={`mailto:${SITE.email}`} className="inline-flex items-center gap-2 hover:text-foreground"><Mail className="h-4 w-4" aria-hidden /> <span dir="ltr">{SITE.email}</span></a>}
          </div>
        )}
      </div>
    </section>
  );
}

export function SiteFooter() {
  const { t } = useLocale();
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">{SITE.name} <span dir="ltr" className="font-normal text-muted-foreground">· {SITE.nameEn}</span></p>
          <p className="mt-1 max-w-xl text-xs leading-6">{t("خدمة مستقلة؛ لسنا تابعين لتطبيق نسك أو وزارة الحج والعمرة ولا معتمدين منهما. العلامات المعروضة في الصور التوضيحية تعود لأصحابها.")}</p>
        </div>
        <nav aria-label={t("روابط التذييل")} className="flex gap-5">
          <Link href="/login" className="hover:text-foreground">{t("تسجيل الدخول")}</Link>
          <Link href="/register" className="hover:text-foreground">{t("إنشاء حساب")}</Link>
          <a href="#faq" className="hover:text-foreground">{t("الأسئلة الشائعة")}</a>
        </nav>
      </div>
    </footer>
  );
}
