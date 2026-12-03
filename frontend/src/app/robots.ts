import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/accounts",
        "/watches",
        "/permits",
        "/forgot-password",
        "/*/dashboard",
        "/*/accounts",
        "/*/watches",
        "/*/permits",
        "/*/forgot-password",
        "/*/permit-download",
      ],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
