export const SITE = {
  name: "شركة ابو مصطفى لحجز الروضة الشريفة",
  nameEn: "شركة ابو مصطفى لحجز الروضة الشريفة",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  /** digits only with country code, e.g. 966500000000 */
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, ""),
};

/** Single place to swap artwork. Files live in /public/images/landing. */
export const IMAGES = {
  hero: { src: "/images/landing/hero-permit.webp", w: 1400, h: 788, alt: "شاشة تأكيد حجز زيارة الروضة الشريفة مع تصريح الدخول ورمز QR" },
  banner: { src: "/images/landing/banner.webp", w: 1536, h: 1024, alt: "بوت ذكي لأتمتة حجز الروضة الشريفة: إدارة الحسابات، مراقبة المواعيد، تنفيذ الحجز واستخراج الباركود" },
  permit: { src: "/images/landing/permit-page.webp", w: 1600, h: 900, alt: "صفحة تأكيد الحجز تعرض رقم التصريح ورمز QR وموعد الزيارة" },
  og: "/images/landing/og.jpg",
};
