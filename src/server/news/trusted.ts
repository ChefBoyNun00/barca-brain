import { TRUSTED_OUTLETS } from "@/config/news";

/**
 * Outlet names as one key, whatever the accents, capitals, spaces or punctuation: Google News
 * spells one outlet several ways ("Barça Universal", "Barca Universal"; "20 Minutos", "20minutos").
 * A name in another alphabet (Chinese, Korean) becomes "" and is never trusted.
 */
const outletKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9א-ת]+/g, "");

const TRUSTED = new Set(TRUSTED_OUTLETS.map(outletKey).filter((key) => key !== ""));

export function isTrustedOutlet(outlet: string): boolean {
  const key = outletKey(outlet);
  return key !== "" && TRUSTED.has(key);
}
