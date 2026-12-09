import { NextResponse, type NextRequest } from "next/server";
import {
  isLocale,
  localeFromAcceptLanguage,
  localeFromCountry,
  type Locale,
} from "@/lib/locale-config";
import { ISO_COUNTRY_CODES } from "@/lib/countries";

const LOCALIZED_ROUTES = new Set([
  "about",
  "accounts",
  "dashboard",
  "forgot-password",
  "login",
  "permit-download",
  "permits",
  "register",
  "watch",
  "watches",
]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [_, firstSegment] = pathname.split("/");
  const countryCode = [
    request.headers.get("x-vercel-ip-country"),
    request.headers.get("cf-ipcountry"),
  ]
    .map((value) => value?.trim().toUpperCase())
    .find((value) => value && ISO_COUNTRY_CODES.some((code) => code === value));
  const detectedCountry = ISO_COUNTRY_CODES.find((code) => code === countryCode);
  let locale: Locale;

  if (isLocale(firstSegment)) {
    locale = firstSegment;
  } else {
    const preferredLocale = request.cookies.get("site-locale")?.value;
    const countryLocale = localeFromCountry(countryCode);
    const browserLocale = localeFromAcceptLanguage(request.headers.get("accept-language"));
    locale = isLocale(preferredLocale)
      ? preferredLocale
      : countryLocale ?? browserLocale ?? (countryCode ? "en" : "ar");

    if (pathname === "/" || LOCALIZED_ROUTES.has(firstSegment)) {
      const localizedUrl = request.nextUrl.clone();
      localizedUrl.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
      return NextResponse.redirect(localizedUrl);
    }

    return NextResponse.next();
  }

  const headers = new Headers(request.headers);
  headers.set("x-site-locale", locale);
  if (detectedCountry) headers.set("x-site-country", detectedCountry);
  const response = NextResponse.next({ request: { headers } });
  response.cookies.set("site-locale", locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
  });
  if (detectedCountry) {
    response.cookies.set("site-country", detectedCountry, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
