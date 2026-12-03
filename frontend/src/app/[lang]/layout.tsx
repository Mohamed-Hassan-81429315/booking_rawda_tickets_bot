import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { isLocale, LOCALES } from "@/lib/locale-config";

const METADATA: Record<string, { title: string; description: string }> = {
  ar: { title: "حجز الروضة الشريفة", description: "متابعة مواعيد الروضة الشريفة وإدارة التصاريح." },
  en: { title: "Rawdah booking", description: "Monitor Rawdah appointments and manage your permits." },
  id: { title: "Pemesanan Rawdah", description: "Pantau jadwal Rawdah dan kelola izin Anda." },
  tr: { title: "Ravza randevusu", description: "Randevuları takip edin ve izinlerinizi yönetin." },
  ur: { title: "روضہ بکنگ", description: "روضہ کے اوقات دیکھیں اور اپنے اجازت ناموں کا انتظام کریں۔" },
  ru: { title: "Запись в Рауду", description: "Следите за временем посещения и управляйте разрешениями." },
  uz: { title: "Ravzaga yozilish", description: "Ravza vaqtlarini kuzating va ruxsatnomalaringizni boshqaring." },
  ky: { title: "Раудага жазылуу", description: "Рауда убакыттарын көзөмөлдөп, уруксаттарыңызды башкарыңыз." },
  ms: { title: "Tempahan Rawdah", description: "Pantau waktu Rawdah dan urus permit anda." },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale = isLocale(lang) ? lang : "ar";
  return {
    title: { absolute: METADATA[locale].title },
    description: METADATA[locale].description,
  };
}

export function generateStaticParams() {
  return LOCALES.map(({ code }) => ({ lang: code }));
}

export default async function LocalizedLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return children;
}
