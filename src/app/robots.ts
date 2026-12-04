import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in screens and internal pages have nothing for search engines.
      disallow: ["/app", "/api", "/auth", "/onboarding", "/dev", "/style-guide"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
