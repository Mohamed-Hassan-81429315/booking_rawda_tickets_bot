import type { Metadata } from "next";
import Home from "../page";
import { SITE } from "@/lib/site";
import { isLocale, LOCALES, type Locale } from "@/lib/locale-config";

const HOME_METADATA: Record<Locale, { title: string; description: string; openGraphLocale: string }> = {
  ar: {
    title: "حجز الروضة الشريفة تلقائيًا | مراقبة المواعيد وتصاريح QR",
    description: "منصة تراقب مواعيد الروضة الشريفة، وتنبهك أو تحجز لك عند توفر موعد، وتحفظ تصريحك ورمز QR.",
    openGraphLocale: "ar_AR",
  },
  en: {
    title: "Rawdah Booking | Appointment Monitoring and QR Permits",
    description: "Monitor Rawdah appointments, get notified or book when a slot is available, and keep your permit and QR code together.",
    openGraphLocale: "en_US",
  },
  id: {
    title: "Pemesanan Rawdah | Pemantauan Jadwal dan Izin QR",
    description: "Pantau jadwal Rawdah, terima pemberitahuan atau lakukan pemesanan saat tersedia, serta simpan izin dan kode QR.",
    openGraphLocale: "id_ID",
  },
  tr: {
    title: "Ravza Randevu | Randevu Takibi ve QR İzinleri",
    description: "Ravza randevularını takip edin, uygunluk olduğunda bildirim alın veya rezervasyon yapın; izin belgenizi ve QR kodunuzu saklayın.",
    openGraphLocale: "tr_TR",
  },
  ur: {
    title: "روضہ بکنگ | اوقات کی نگرانی اور QR اجازت نامے",
    description: "روضہ کے اوقات دیکھیں، دستیابی پر اطلاع یا بکنگ حاصل کریں، اور اپنا اجازت نامہ اور QR کوڈ محفوظ رکھیں۔",
    openGraphLocale: "ur_PK",
  },
  ru: {
    title: "Запись в Рауду | Мониторинг времени и QR-разрешения",
    description: "Следите за доступностью времени в Рауде, получайте уведомления или оформляйте запись и храните QR-разрешение.",
    openGraphLocale: "ru_RU",
  },
  uz: {
    title: "Ravzaga yozilish | Vaqtlarni kuzatish va QR ruxsatnomalar",
    description: "Ravza uchun bo‘sh vaqtlarni kuzating, xabarnoma oling yoki band qiling, ruxsatnoma va QR-kodingizni saqlang.",
    openGraphLocale: "uz_UZ",
  },
  ky: {
    title: "Раудага жазылуу | Убакыттарды көзөмөлдөө жана QR уруксаттары",
    description: "Раудадагы бош убакыттарды көзөмөлдөп, кабарлама алыңыз же жазылыңыз, уруксат кагазыңызды жана QR-кодуңузду сактаңыз.",
    openGraphLocale: "ky_KG",
  },
  ms: {
    title: "Tempahan Rawdah | Pemantauan Janji Temu dan Permit QR",
    description: "Pantau waktu Rawdah, terima pemberitahuan atau buat tempahan apabila tersedia, dan simpan permit serta kod QR anda.",
    openGraphLocale: "ms_MY",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: value } = await params;
  const lang = isLocale(value) ? value : "ar";
  const copy = HOME_METADATA[lang];
  return {
    title: { absolute: copy.title },
    description: copy.description,
    alternates: {
      canonical: `/${lang}`,
      languages: Object.fromEntries(LOCALES.map(({ code }) => [code, `${SITE.url}/${code}`])),
    },
    openGraph: {
      type: "website",
      locale: copy.openGraphLocale,
      url: `/${lang}`,
      siteName: SITE.name,
      title: copy.title,
      description: copy.description,
    },
  };
}

export default function LocalizedHome() {
  return <Home />;
}
