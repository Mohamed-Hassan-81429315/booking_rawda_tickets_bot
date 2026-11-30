import type { Metadata } from "next";
import { Hero } from "@/components/landing/hero";
import { Contact, Faq, Features, HowItWorks, PermitPreview, Security, Showcase, SiteFooter } from "@/components/landing/sections";
import { SiteHeader } from "@/components/landing/site-header";
import { IMAGES, SITE } from "@/lib/site";

const TITLE = "حجز الروضة الشريفة تلقائيًا | مراقبة المواعيد وتصاريح QR";
const DESC = "منصة تراقب مواعيد الروضة الشريفة على مدار الساعة، وتنبّهك أو تحجز لك تلقائيًا فور توفر الإتاحة، وتحفظ تصريحك ورمز QR في مكان واحد.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  keywords: ["حجز الروضة الشريفة", "موعد الروضة", "تصريح الروضة", "حجز الروضة عبر نسك", "المسجد النبوي", "رياض الجنة"],
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "ar_AR", url: "/", siteName: SITE.name, title: TITLE, description: DESC, images: [{ url: IMAGES.og, width: 1200, height: 630, alt: SITE.name }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [IMAGES.og] },
};

export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">تخطي إلى المحتوى</a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Features />
        <Showcase />
        <HowItWorks />
        <PermitPreview />
        <Security />
        <Faq />
        <Contact />
      </main>
      <SiteFooter />
    </>
  );
}
