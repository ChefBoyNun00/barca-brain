/**
 * The page with the full text of a free licence, from its short name on Wikimedia ("CC BY-SA 4.0").
 * Creative Commons asks for this link beside every photo. null for public domain, which has none.
 */
export function licenceUrl(name: string | null | undefined): string | null {
  if (!name) return null;
  if (/^CC0/i.test(name)) return "https://creativecommons.org/publicdomain/zero/1.0/";
  const [, kind, version, country] = /^CC (BY(?:-SA)?) (\d\.\d)(?: ([a-z]{2,3}))?$/i.exec(name.trim()) ?? [];
  if (!kind || !version) return null;
  return `https://creativecommons.org/licenses/${[kind, version, country].filter(Boolean).join("/").toLowerCase()}/`;
}
