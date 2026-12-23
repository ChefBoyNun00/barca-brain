import { getEnvVars } from "@/config/env";
import { HIGHLIGHTLY } from "@/config/highlightly";
import { ProviderError } from "../types";

export const PROVIDER_NAME = "highlightly";

export type HighlightlyReply = {
  body: unknown;
  /** Requests left today, as Highlightly counts them. Null when it did not say. */
  requestsLeft: number | null;
};

export type FetchHighlightly = (
  path: string,
  params: Record<string, string | number>,
) => Promise<HighlightlyReply>;

function readRequestsLeft(headers: Headers): number | null {
  const text = headers.get("x-ratelimit-requests-remaining");
  return text !== null && /^\d+$/.test(text) ? Number(text) : null;
}

/** One GET, with no retries: the job runs again soon, and every request counts against the day. */
export function createHighlightlyFetch(apiKey: string): FetchHighlightly {
  return async (path, params) => {
    const url = new URL(path, HIGHLIGHTLY.baseUrl);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, String(value));
    const context = { provider: PROVIDER_NAME, endpoint: path, params };

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { [HIGHLIGHTLY.authHeader]: apiKey, accept: "application/json" },
        signal: AbortSignal.timeout(HIGHLIGHTLY.requestTimeoutMs),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown error";
      throw new ProviderError(`Network failure calling ${path}: ${reason}`, context);
    }
    if (response.status !== 200) {
      throw new ProviderError(`HTTP ${response.status} from ${path}`, { ...context, httpStatus: response.status });
    }
    try {
      return { body: (await response.json()) as unknown, requestsLeft: readRequestsLeft(response.headers) };
    } catch {
      throw new ProviderError(`Not JSON from ${path}`, { ...context, httpStatus: response.status });
    }
  };
}

export const createHighlightlyFetchFromEnv = (): FetchHighlightly =>
  createHighlightlyFetch(getEnvVars(["HIGHLIGHTLY_KEY"]).HIGHLIGHTLY_KEY);
