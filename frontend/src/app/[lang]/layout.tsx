import { notFound } from "next/navigation";
import { isLocale, LOCALES } from "@/lib/locale-config";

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
