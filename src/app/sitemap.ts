import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_URL, SITEMAP_PAGES, SITEMAP_STORIES_LIMIT } from "@/config/site";
import { getAppDatabase } from "@/server/db/app-database";
import { getSitemapStories } from "@/server/db/queries/news";

/** The list of addresses we hand to search engines: our pages, then every written-up story. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Read on each request, so a new story is listed at once and the build needs no database.
  await connection();
  const stories = await getSitemapStories(getAppDatabase(), SITEMAP_STORIES_LIMIT);
  return [
    ...SITEMAP_PAGES.map((path) => ({ url: new URL(path, SITE_URL).href })),
    ...stories.map((story) => ({
      url: new URL(`/news/${story.topic}`, SITE_URL).href,
      lastModified: story.writtenAt,
    })),
  ];
}
