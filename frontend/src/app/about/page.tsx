import { BellRing, KeyRound, LockKeyhole, QrCode, ShieldCheck, Sparkles, UserRound, Zap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "من نحن | الروضة الشريفة",
  description: "منصة متكاملة لمتابعة المواعيد المتاحة لزيارة الروضة الشريفة، وإدارة حسابات نسك، وحفظ التصاريح بأمان.",
};

const STATS = [
  { value: "٣٠ ثانية", label: "بين كل فحص وآخر للمواعيد" },
  { value: "صفر", label: "كلمات مرور نسك مخزّنة لدينا" },
  { value: "+٣٠", label: "اختبار آلي يحمي الجودة" },
];

const FEATURES = [
  { icon: UserRound, title: "حسابك في دقيقة", text: "أنشئ حسابًا وسجّل الدخول بسهولة. نسيت كلمة المرور؟ يصلك رمز تحقق على بريدك لاستعادتها فورًا." },
  { icon: ShieldCheck, title: "أمان بلا تنازل", text: "لا نخزّن كلمة مرور نسك ولا رمز التحقق أبدًا. نحتفظ بجلسة مشفّرة فقط، وتبقى السيطرة بيدك." },
  { icon: BellRing, title: "عيون ساهرة على المواعيد", text: "نفحص المواعيد في الخلفية كل ٣٠ ثانية، ونرسل لك إشعارًا واحدًا مرتبًا بدل سيل من التنبيهات." },
  { icon: Zap, title: "احجز بنفسك أو دعنا نحجز", text: "اختر الحجز اليدوي أو التلقائي عند ظهور موعد مناسب، مع حماية كاملة من الحجز المزدوج." },
  { icon: QrCode, title: "تصريحك بين يديك", text: "نستخرج رمز QR من تصريحك سواء وصل صورة أو ملف PDF، ونحفظه لتعرضه أو تنزّله متى احتجت." },
  { icon: Sparkles, title: "تجربة مصقولة", text: "رسائل بريد احترافية لرموز التحقق، ووضع فاتح وداكن، وواجهة عربية تعمل بسلاسة على الجوال والحاسوب." },
];

const STEPS = [
  { title: "أضف حساب نسك", text: "سجّل معرّف حسابك في ثوانٍ." },
  { title: "فعّله برمز يصلك", text: "الرمز يصل إلى صاحب الحساب فقط، ويُدخله بنفسه." },
  { title: "أنشئ مراقبة", text: "حدّد التواريخ والفترة وعدد الزوار، واختر الحجز التلقائي إن رغبت." },
  { title: "استلم تصريحك", text: "يظهر التصريح ورمز QR في صفحة التصاريح جاهزًا للحفظ." },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link href="/about" className="flex items-center gap-2 font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-lg text-white" style={{ background: "hsl(var(--brand))" }} aria-hidden>ر</span>
            الروضة الشريفة
          </Link>
          <nav className="flex items-center gap-1" aria-label="التنقل">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm"><Link href="/login">تسجيل الدخول</Link></Button>
            <Button asChild size="sm"><Link href="/register">ابدأ الآن</Link></Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div className="animate-fade-up">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden /> تكامل مع نسك عبر واجهة مصرّح بها
            </span>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">نظام ويب لمراقبة مواعيد الروضة الشريفة وإدارة التصاريح</h1>
            <p className="mt-5 max-w-xl text-base leading-8 text-muted-foreground">
              منصة متكاملة تجمع واجهة ويب وواجهة برمجية ومهام خلفية، لتتابع المواعيد المتاحة لزيارة الروضة الشريفة، وتدير حسابات نسك، وتحفظ تصاريحك في مكان واحد.
              ونحن ملتزمون بإجراءات الأمان: رمز التحقق يصل إلى صاحب الحساب ويُدخله بنفسه.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="h-11 px-6"><Link href="/register">أنشئ حسابك مجانًا</Link></Button>
              <Button asChild variant="outline" className="h-11 px-6"><Link href="/login">لدي حساب</Link></Button>
            </div>
          </div>

          <div className="relative hidden aspect-[4/5] overflow-hidden rounded-lg border border-border shadow-sm lg:block" aria-hidden>
            <div className="absolute inset-0 bg-cover bg-top dark:brightness-75" style={{ backgroundImage: "url(/images/rawdah.jpg)" }} />
            <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(to top, hsl(var(--brand) / .75), transparent 45%)" }} />
          </div>
        </section>

        <section aria-label="أرقام" className="border-y border-border bg-card">
          <dl className="mx-auto grid max-w-6xl gap-px px-5 sm:grid-cols-3">
            {STATS.map((s) => (
              <div key={s.label} className="py-7 text-center">
                <dt className="sr-only">{s.label}</dt>
                <dd className="text-3xl font-bold text-primary">{s.value}</dd>
                <dd className="mt-1 text-sm text-muted-foreground">{s.label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16" aria-labelledby="features">
          <h2 id="features" className="text-2xl font-bold sm:text-3xl">كل ما تحتاجه لزيارة أيسر</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">مزايا منفّذة وجاهزة للاستخدام، صُمّمت لتوفر عليك الوقت وتحفظ لك الأمان.</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/40">
                <span className="mb-4 grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-y border-border bg-muted/50" aria-labelledby="how">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 id="how" className="text-2xl font-bold sm:text-3xl">كيف تعمل المنصة؟</h2>
            <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative rounded-lg bg-card p-6">
                  <span className="mb-3 grid h-9 w-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{(i + 1).toLocaleString("ar-EG")}</span>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-7 text-muted-foreground">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16" aria-labelledby="security">
          <div className="grid gap-8 overflow-hidden rounded-lg p-8 text-white md:grid-cols-[auto_1fr] md:items-center md:p-12" style={{ background: "hsl(var(--brand))" }}>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10"><KeyRound className="h-7 w-7" aria-hidden /></span>
            <div>
              <h2 id="security" className="text-2xl font-bold">الأمان أولًا، وبلا استثناء</h2>
              <p className="mt-3 max-w-2xl leading-8 text-white/80">
                رمز التحقق يصل إلى صاحب الحساب ويُدخله بنفسه، ولا نتجاوزه أو نخزّنه. لا نحتفظ بكلمة مرور نسك، بل بجلسة مشفّرة فقط، وكل بياناتك معزولة عن غيرك.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20 text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">جاهز لتبدأ؟</h2>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">أنشئ حسابك الآن واترك المتابعة لنا، وتفرّغ لتحضير زيارتك.</p>
          <Button asChild className="mt-6 h-11 px-8"><Link href="/register">ابدأ الآن</Link></Button>
        </section>
      </main>

      <footer className="border-t border-border">
        <p className="mx-auto max-w-6xl px-5 py-6 text-xs leading-6 text-muted-foreground">
          منصة مستقلة وغير تابعة لتطبيق نسك أو لأي جهة رسمية. الحجز الفعلي عبر نسك يتطلب واجهة تكامل مصرّح بها.
        </p>
      </footer>
    </div>
  );
}
