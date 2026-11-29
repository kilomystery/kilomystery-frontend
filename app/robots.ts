import type { MetadataRoute } from "next";
import { CANONICAL_SITE_URL } from "@/src/seo/site";

export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === "preview") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] },
    sitemap: `${CANONICAL_SITE_URL}/sitemap.xml`,
  };
}
