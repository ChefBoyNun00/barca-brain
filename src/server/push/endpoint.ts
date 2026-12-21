import { z } from "zod";
import { MAX_ENDPOINT_LENGTH, PUSH_HOST_SUFFIXES, PUSH_HOSTS } from "@/config/push";
import { LANGUAGES } from "@/i18n/dictionary";

/** True only for an https address on a browser push service. */
export function isPushEndpoint(value: string): boolean {
  if (value.length > MAX_ENDPOINT_LENGTH) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  return (
    (PUSH_HOSTS as readonly string[]).includes(host) ||
    PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  );
}

const key = z.string().min(8).max(200).regex(/^[A-Za-z0-9_-]+$/);

/** What the browser's PushSubscription.toJSON() gives, plus the reader's language. */
export const subscribeBodySchema = z.object({
  endpoint: z.string().refine(isPushEndpoint, "not a push service address"),
  keys: z.object({ p256dh: key, auth: key }),
  language: z.enum(LANGUAGES),
});
export type SubscribeBody = z.infer<typeof subscribeBodySchema>;

export const unsubscribeBodySchema = z.object({
  endpoint: z.string().refine(isPushEndpoint, "not a push service address"),
});
