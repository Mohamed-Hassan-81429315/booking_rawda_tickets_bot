"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isLocale, localeDirection, LOCALES, type Locale } from "@/lib/locale-config";

export { LOCALES, type Locale } from "@/lib/locale-config";

const MESSAGES = {
  ar: {
    home: "الرئيسية", services: "الخدمات", how: "كيف نعمل", availability: "المواعيد المتاحة", contact: "اتصل بنا",
    login: "دخول الزائر", register: "ابدأ الآن", language: "اللغة", menu: "القائمة",
    monitoring: "المراقبة", permits: "التصاريح", accounts: "الحسابات",
    eyebrow: "خدمة ذكية لمتابعة مواعيد الروضة الشريفة",
    title: "احجز موعدك في الروضة الشريفة دون متابعة يدوية",
    description: "تتابع المنصة المواعيد المتاحة، وترسل لك تنبيهًا أو تحجز لك عند توفر موعد، ثم تحفظ تصريحك ورمز QR في مكان واحد.",
    start: "ابدأ الآن", learn: "كيف تعمل المنصة؟",
    chips: ["تحقق آمن برمز OTP", "إشعارات فورية", "تصاريح QR جاهزة"],
    preview: "صورة توضيحية ببيانات تجريبية",
  },
  en: {
    home: "Home", services: "Services", how: "How it works", availability: "Available times", contact: "Contact",
    login: "Sign in", register: "Get started", language: "Language", menu: "Main menu",
    monitoring: "Monitoring", permits: "Permits", accounts: "Accounts",
    eyebrow: "Smart Rawdah appointment assistance",
    title: "Book your Rawdah visit without constant manual checking",
    description: "We monitor availability, notify you or book when a suitable time appears, and keep your permit and QR code together.",
    start: "Get started", learn: "How it works",
    chips: ["Secure OTP verification", "Timely notifications", "Permit QR codes"],
    preview: "Illustration with sample data",
  },
  id: {
    home: "Beranda", services: "Layanan", how: "Cara kerja", availability: "Jadwal tersedia", contact: "Hubungi kami",
    login: "Masuk", register: "Mulai sekarang", language: "Bahasa", menu: "Menu utama",
    monitoring: "Pemantauan", permits: "Izin", accounts: "Akun",
    eyebrow: "Bantuan cerdas untuk jadwal Rawdah",
    title: "Pesan kunjungan Rawdah tanpa terus memeriksa secara manual",
    description: "Kami memantau ketersediaan, memberi tahu Anda atau memesan saat jadwal yang sesuai tersedia, lalu menyimpan izin dan kode QR Anda.",
    start: "Mulai sekarang", learn: "Cara kerja",
    chips: ["Verifikasi OTP yang aman", "Notifikasi tepat waktu", "Kode QR izin"],
    preview: "Ilustrasi dengan data contoh",
  },
  tr: {
    home: "Ana sayfa", services: "Hizmetler", how: "Nasıl çalışır", availability: "Uygun randevular", contact: "İletişim",
    login: "Giriş yap", register: "Hemen başlayın", language: "Dil", menu: "Ana menü",
    monitoring: "Takip", permits: "İzinler", accounts: "Hesaplar",
    eyebrow: "Ravza randevuları için akıllı takip hizmeti",
    title: "Sürekli manuel kontrol etmeden Ravza ziyaretinizi planlayın",
    description: "Uygunluk durumunu takip eder, uygun bir saat açıldığında sizi bilgilendirir veya rezervasyon yapar; izin belgenizi ve QR kodunuzu saklarız.",
    start: "Hemen başlayın", learn: "Nasıl çalışır?",
    chips: ["Güvenli OTP doğrulaması", "Anlık bildirimler", "QR izin belgeleri"],
    preview: "Örnek veriler içeren görsel",
  },
  ur: {
    home: "مرکزی صفحہ", services: "خدمات", how: "طریقۂ کار", availability: "دستیاب اوقات", contact: "رابطہ",
    login: "سائن اِن", register: "ابھی شروع کریں", language: "زبان", menu: "مرکزی مینو",
    monitoring: "نگرانی", permits: "اجازت نامے", accounts: "اکاؤنٹس",
    eyebrow: "روضہ کے اوقات کے لیے ذہین معاونت",
    title: "بار بار دستی طور پر دیکھے بغیر روضہ کی زیارت بک کریں",
    description: "ہم دستیابی پر نظر رکھتے ہیں، مناسب وقت ملنے پر آپ کو اطلاع دیتے یا بکنگ کرتے ہیں، اور اجازت نامہ اور QR کوڈ محفوظ رکھتے ہیں۔",
    start: "ابھی شروع کریں", learn: "یہ کیسے کام کرتا ہے؟",
    chips: ["محفوظ OTP تصدیق", "فوری اطلاعات", "QR اجازت نامے"],
    preview: "نمونہ ڈیٹا کے ساتھ وضاحتی تصویر",
  },
  ru: {
    home: "Главная", services: "Услуги", how: "Как это работает", availability: "Доступное время", contact: "Контакты",
    login: "Войти", register: "Начать", language: "Язык", menu: "Главное меню",
    monitoring: "Отслеживание", permits: "Разрешения", accounts: "Аккаунты",
    eyebrow: "Умный помощник для записи в Рауду",
    title: "Запишитесь в Рауду без постоянной ручной проверки",
    description: "Мы отслеживаем свободное время, уведомляем вас или оформляем запись, когда появляется подходящий вариант, и храним разрешение вместе с QR-кодом.",
    start: "Начать", learn: "Как это работает?",
    chips: ["Безопасная проверка OTP", "Мгновенные уведомления", "QR-коды разрешений"],
    preview: "Иллюстрация с демонстрационными данными",
  },
  uz: {
    home: "Bosh sahifa", services: "Xizmatlar", how: "Qanday ishlaydi", availability: "Bo‘sh vaqtlar", contact: "Aloqa",
    login: "Kirish", register: "Boshlash", language: "Til", menu: "Asosiy menyu",
    monitoring: "Kuzatuv", permits: "Ruxsatnomalar", accounts: "Hisoblar",
    eyebrow: "Ravza uchrashuvlari uchun aqlli yordam",
    title: "Doimiy tekshirmasdan Ravzaga tashrifni bron qiling",
    description: "Bo‘sh vaqtlarni kuzatamiz, mos vaqt paydo bo‘lganda sizga xabar beramiz yoki bron qilamiz, ruxsatnoma va QR-kodingizni saqlaymiz.",
    start: "Boshlash", learn: "Qanday ishlaydi?",
    chips: ["Xavfsiz OTP tasdiqlash", "Tezkor bildirishnomalar", "QR ruxsatnomalar"],
    preview: "Namuna ma’lumotlari bilan tasvir",
  },
  ky: {
    home: "Башкы бет", services: "Кызматтар", how: "Кантип иштейт", availability: "Бош убакыттар", contact: "Байланыш",
    login: "Кирүү", register: "Баштоо", language: "Тил", menu: "Негизги меню",
    monitoring: "Көзөмөл", permits: "Уруксаттар", accounts: "Аккаунттар",
    eyebrow: "Раудага жазылуу үчүн акылдуу жардам",
    title: "Үзгүлтүксүз кол менен текшербей эле Раудага жазылыңыз",
    description: "Бош убакыттарды көзөмөлдөп, ылайыктуу убакыт чыкканда кабарлайбыз же жазабыз, уруксат кагазыңызды жана QR-кодуңузду сактайбыз.",
    start: "Баштоо", learn: "Кантип иштейт?",
    chips: ["Коопсуз OTP текшерүүсү", "Ыкчам эскертмелер", "QR уруксаттары"],
    preview: "Үлгү маалыматтары бар иллюстрация",
  },
  ms: {
    home: "Laman utama", services: "Perkhidmatan", how: "Cara ia berfungsi", availability: "Waktu tersedia", contact: "Hubungi kami",
    login: "Log masuk", register: "Mula sekarang", language: "Bahasa", menu: "Menu utama",
    monitoring: "Pemantauan", permits: "Permit", accounts: "Akaun",
    eyebrow: "Bantuan pintar untuk janji temu Rawdah",
    title: "Tempah lawatan Rawdah tanpa perlu menyemak secara manual",
    description: "Kami memantau ketersediaan, memaklumkan anda atau membuat tempahan apabila waktu yang sesuai dibuka, dan menyimpan permit serta kod QR anda.",
    start: "Mula sekarang", learn: "Cara ia berfungsi",
    chips: ["Pengesahan OTP selamat", "Pemberitahuan segera", "Kod QR permit"],
    preview: "Ilustrasi dengan data contoh",
  },
} satisfies Record<Locale, {
  home: string; services: string; how: string; availability: string; contact: string;
  login: string; register: string; language: string; menu: string; monitoring: string;
  permits: string; accounts: string; eyebrow: string;
  title: string; description: string; start: string; learn: string; chips: string[];
  preview: string;
}>;

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  messages: (typeof MESSAGES)[Locale];
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function localeFromPath(pathname: string): Locale | null {
  const firstSegment = pathname.split("/")[1];
  return isLocale(firstSegment) ? firstSegment : null;
}

export function LocaleProvider({ children, initialLocale }: { children: React.ReactNode; initialLocale: Locale }) {
  const pathname = usePathname();
  const router = useRouter();
  const pathLocale = localeFromPath(pathname);
  const [locale, setLocaleState] = useState<Locale>(pathLocale ?? initialLocale);

  useEffect(() => {
    if (pathLocale && pathLocale !== locale) setLocaleState(pathLocale);
    document.documentElement.lang = locale;
    document.documentElement.dir = localeDirection(locale);
  }, [locale, pathLocale]);

  const setLocale = (nextLocale: Locale) => {
    const pathWithoutLocale = pathLocale
      ? pathname.slice(pathLocale.length + 1)
      : pathname;
    const nextPath = `/${nextLocale}${pathWithoutLocale ? `/${pathWithoutLocale}` : ""}`;
    const secure = window.location.protocol === "https:" ? ";Secure" : "";
    document.cookie = `site-locale=${nextLocale};Path=/;Max-Age=31536000;SameSite=Lax${secure}`;
    setLocaleState(nextLocale);
    router.replace(`${nextPath}${window.location.search}${window.location.hash}`);
  };

  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    setLocale,
    messages: MESSAGES[locale],
  }), [locale, pathname]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error("useLocale must be used within LocaleProvider");
  return value;
}
