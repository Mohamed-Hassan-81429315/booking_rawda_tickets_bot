import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const PERIOD_AR: Record<string, string> = {
  any: "أي فترة", morning: "صباحًا", afternoon: "ظهرًا", evening: "مساءً",
};
export const fmtDate = (iso: string, locale = "ar") =>
  new Date(iso).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const todayISO = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

/** Backend timestamps may omit the timezone; treat those as UTC. */
export const parseUtc = (iso: string) => new Date(/(Z|[+-]\d\d:?\d\d)$/i.test(iso) ? iso : `${iso}Z`);

export function timeAgo(iso: string, locale = "ar"): string {
  const sec = (Date.now() - parseUtc(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (sec < 45) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(0, "second");
  if (sec < 3600) return rtf.format(-Math.round(sec / 60), "minute");
  if (sec < 86400) return rtf.format(-Math.round(sec / 3600), "hour");
  return rtf.format(-Math.round(sec / 86400), "day");
}

export function dayLabel(iso: string, locale = "ar"): string {
  const d = parseUtc(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(new Date()) - startOf(d)) / 86400000);
  if (diff <= 0) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(0, "day");
  if (diff === 1) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-1, "day");
  return d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
}

export const shortDate = (isoDate: string, locale = "ar") =>
  new Date(`${isoDate}T00:00:00`).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
