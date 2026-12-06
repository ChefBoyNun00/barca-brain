import { ASK_IS_OPEN } from "./ai";

/**
 * The site's full address, for link previews, robots.txt and the sitemap. Vercel tells us the
 * live one (also on previews, so they never advertise themselves); locally it is localhost.
 */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

/**
 * The pages search engines are told about, besides the news stories. Add a new public page here.
 * Ask joins by itself once it is open: until then it is only a "coming soon" note.
 */
export const SITEMAP_PAGES: readonly string[] = [
  "/",
  "/news",
  "/matches",
  "/table",
  "/squad",
  "/insights",
  "/season",
  "/club",
  "/shirt",
  "/credits",
  ...(ASK_IS_OPEN ? ["/ask"] : []),
];

/** Newest stories first. A sitemap may hold 50,000 addresses, so this is only a safety limit. */
export const SITEMAP_STORIES_LIMIT = 1_000;

/**
 * Topics that work as a /news/[topic] address; the story page answers "not found" to others.
 * TODO(debt): get-story-data.ts has its own copy of this rule — src/features/news is being
 * redesigned on another branch — once that is merged, use this one there too.
 */
export const STORY_TOPIC_PATTERN = "^[a-z0-9][a-z0-9-]{0,79}$";
