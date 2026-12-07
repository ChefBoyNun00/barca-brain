import type { MetadataRoute } from "next";
import { SITE_COLOR, SITE_DESCRIPTION, SITE_NAME } from "@/config/site";

/** What a phone uses when someone adds the site to their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "he",
    dir: "rtl",
    start_url: "/",
    display: "standalone",
    background_color: SITE_COLOR,
    theme_color: SITE_COLOR,
    icons: [
      { src: "/icons/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
