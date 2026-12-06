import { DEFAULT_LANGUAGE } from "@/config/display";
import { LANGUAGES, type Language } from "./dictionary";

/**
 * The language a visitor gets before choosing one (DEFAULT_LANGUAGE), checked against LANGUAGES.
 * Kept out of language.tsx (a client module) so the server layout can read the plain value too.
 */
export const FIRST_VISIT_LANGUAGE: Language = LANGUAGES.find((language) => language === DEFAULT_LANGUAGE) ?? "en";
