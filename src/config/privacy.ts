// What a visitor can say yes or no to, and how long the answer lasts.
//
// Only things nobody asked for need a yes: counting the visit, and remembering when the news was
// last opened. What a visitor sets themselves (language, display options, picks, match alerts) is
// saved because they asked for it, so it is listed on /privacy but not asked about here.
// To add a purpose: add its id here, its words under "consent.<id>" in the dictionary, check
// isAllowed("<id>") where it is used, and raise CONSENT_VERSION so everyone is asked again.

export const CONSENT_PURPOSES = ["visits", "memory"] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** Raise it when a purpose is added or changes meaning: old answers then no longer count. */
export const CONSENT_VERSION = 1;
export const CONSENT_STORAGE_KEY = "barca-brain:consent";
/** After this long we ask again. Six months is what France's regulator (CNIL) recommends. */
export const CONSENT_LASTS_DAYS = 180;

/** Everything the app saves in a browser starts with this, so "delete my data" can find it all. */
export const STORAGE_PREFIX = "barca-brain:";

/** Where on /privacy the choices are, for links to them. */
export const PRIVACY_CHOICES_ID = "choices";
/** Added to the address after "delete my data", so the page can say it is done. */
export const DELETED_PARAM = "deleted";
