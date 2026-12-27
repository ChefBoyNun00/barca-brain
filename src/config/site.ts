
/** Link previews and the sitemap need full addresses. Vercel tells us the live one; locally it is localhost. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const SITE_NAME = "Casa Barça";
/** The line under the name on the opening screen and while a page loads. The same in every language. */
export const SITE_SLOGAN = "Més que un club";

/**
 * Where people ask for a photo or article to be taken down, shown on /credits. Use an address
 * made for the site, not a personal one. While it is null the line is not shown at all.
 */
export const CONTACT_EMAIL: string | null = null;
/**
 * Who runs the site, shown with the contact address on the small-print pages. Israel's privacy law
 * wants a name there. A person or a company. While it is null the line is not shown.
 */
export const OPERATOR_NAME: string | null = null;
export const SITE_DESCRIPTION = "החדשות של בארסה מכל העיתונות, מסוכמות בעברית. תוצאות, טבלה ותובנות. חינם.";

/** The app's night colour (--night in premium.css), for the phone's own bars and opening screen. */
export const SITE_COLOR = "#0b0a16";

/** Pages search engines should know. Ask is left out while it needs an access code. */
export const SITEMAP_PATHS = [
  "/", "/news", "/today", "/matches", "/table", "/squad", "/insights", "/club", "/season", "/credits",
  "/privacy", "/terms", "/accessibility",
];
