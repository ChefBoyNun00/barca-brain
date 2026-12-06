import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

/**
 * Every page is open to search engines; only the API is not. /card must stay open: WhatsApp,
 * Facebook and others fetch their link-preview pictures from there, and some obey this file.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
