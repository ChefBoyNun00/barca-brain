// Models and limits for everything that calls Claude. Change these here, never in logic.

/**
 * Is Ask Blaugrana open to every visitor? While false, the site shows it as "coming soon": the
 * corner button and /ask show a short note instead of the chat, and the "ask about this" links
 * are hidden. The API keeps its access code either way. Before turning this on: remove the
 * ASK_ACCESS_CODE requirement in production and check DAILY_REQUEST_BUDGET / ASK_REQUESTS_PER_HOUR.
 */
export const ASK_IS_OPEN = false;

/** Ask Blaugrana: per docs/05_ASK_BARCA_AI.md, Sonnet by default. */
export const ASK_MODEL = "claude-sonnet-5-5";

/** Translating headlines is high volume and simple, the doc's "cheap mode" case. */
export const NEWS_MODEL = "claude-haiku-5-5";

/** Everything put into Hebrew: the part Israeli readers see, where Haiku made real mistakes. */
export const HEBREW_MODEL = "claude-sonnet-5-5";

/** The Insights page's match previews: a few a day, read closely by fans, so Sonnet. */
export const PREVIEW_MODEL = "claude-sonnet-5-5";
export const PREVIEW_MAX_OUTPUT_TOKENS = 2_000;

export const ASK_MAX_TOOL_ROUNDS = 6;
export const ASK_MAX_OUTPUT_TOKENS = 4_000;
export const ASK_MAX_MESSAGES = 12;
export const ASK_MAX_MESSAGE_CHARS = 8_000;
export const ASK_REQUESTS_PER_HOUR = 30;

export const NEWS_MAX_OUTPUT_TOKENS = 16_000;

export const ASK_SEARCH_NEWS_LIMIT = 12;
export const ASK_TOP_PLAYERS_MAX = 15;

/**
 * Dollars per million tokens, only for the cost line in the news log. Read from Claude's price page on
 * 24 Dec 2026; update when a model above changes. Haiku costs more for prompts over 100,000 tokens,
 * which the news never comes near.
 */
export const MODEL_PRICES = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
};
export type PricedModel = keyof typeof MODEL_PRICES;
