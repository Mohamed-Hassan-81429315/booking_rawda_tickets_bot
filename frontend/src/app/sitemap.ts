import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { LOCALES } from "@/lib/locale-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/about", "/login", "/register"];
  return LOCALES.flatMap(({ code }) => paths.map((path) => ({
    url: `${SITE.url}/${code}${path}`,
    changeFrequency: "monthly" as const,
    priority: path === "" ? 1 : 0.4,
    alternates: {
      languages: Object.fromEntries(LOCALES.map(({ code: alternate }) => [alternate, `${SITE.url}/${alternate}${path}`])),
    },
  })));
}
