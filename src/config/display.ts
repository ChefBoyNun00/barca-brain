// How the app shows data. Change these here, never in components.

export const DISPLAY_LOCALE = "en-GB";
/** Dates and months are written in the visitor's language: 8 Nov in English, 8 בנוב׳ in Hebrew. */
export const DISPLAY_LOCALES = { en: "en-GB", he: "he-IL" } as const;
export const DISPLAY_TIME_ZONE = "Asia/Jerusalem";
/** Barça's crest, from the same crest host as every opponent's. */
export const BARCA_CREST_URL = "https://crests.football-data.org/81.png";
/** Casa Barça's own crest, for the header: not the club's crest. */
export const SITE_LOGO_URL = "/brand/casa-barca-crest.png";
/** The same crest, sharp enough for the opening screen and the loader. */
export const SITE_LOGO_LARGE_URL = "/brand/casa-barca-crest-large.webp";
export const RACE_TEAMS_LIMIT = 4;

/** Provider names fans do not use. Anything not listed shows as it arrives. */
export const COMPETITION_DISPLAY_NAMES: Record<string, string> = {
  "Primera Division": "La Liga",
  "UEFA Champions League": "Champions League",
  // FotMob's spelling (head-to-head lists, scouted matches).
  LaLiga: "La Liga",
};

/** The same competitions as Israeli fans and press name them. Anything not listed falls back to English. */
export const COMPETITION_DISPLAY_NAMES_HE: Record<string, string> = {
  "Primera Division": "לה ליגה",
  "UEFA Champions League": "ליגת האלופות",
  "Copa del Rey": "גביע המלך",
  "Supercopa de España": "הסופרקופה",
  // FotMob's spellings (head-to-head lists, scouted matches).
  LaLiga: "לה ליגה",
  "Champions League": "ליגת האלופות",
  "Europa League": "הליגה האירופית",
  "Super Cup": "הסופרקופה",
  Supercopa: "הסופרקופה",
  "UEFA Europa League": "הליגה האירופית",
  "FIFA Club World Cup": "מונדיאל המועדונים",
};

/**
 * Teams as the Israeli sports press writes them, keyed by the short name the provider sends.
 * Spanish teams use their full Hebrew name where the press does (אתלטיקו מדריד, not "Atleti").
 * A team not listed shows as it arrives, in Latin letters. Add new opponents here.
 */
export const TEAM_DISPLAY_NAMES_HE: Record<string, string> = {
  // La Liga
  "Barça": "בארסה",
  "Real Madrid": "ריאל מדריד",
  Atleti: "אתלטיקו מדריד",
  Athletic: "אתלטיק בילבאו",
  "Real Betis": "בטיס",
  "Real Sociedad": "ריאל סוסיאדד",
  "Sevilla FC": "סביליה",
  Villarreal: "ויאריאל",
  Valencia: "ולנסיה",
  Celta: "סלטה ויגו",
  Osasuna: "אוסאסונה",
  "Alavés": "אלאבס",
  Espanyol: "אספניול",
  "Rayo Vallecano": "ראיו וייקאנו",
  Getafe: "חטאפה",
  Levante: "לבאנטה",
  Elche: "אלצ׳ה",
  "Málaga": "מלאגה",
  Deportivo: "דפורטיבו לה קורוניה",
  Santander: "ראסינג סנטנדר",
  Zaragoza: "ריאל סרגוסה",
  // Europe
  Arsenal: "ארסנל",
  Liverpool: "ליברפול",
  "Man City": "מנצ׳סטר סיטי",
  "Man United": "מנצ׳סטר יונייטד",
  "Aston Villa": "אסטון וילה",
  PSG: "פריז סן ז׳רמן",
  Lille: "ליל",
  "RC Lens": "לאנס",
  Bayern: "באיירן מינכן",
  "Bayern München": "באיירן מינכן",
  Barcelona: "ברצלונה",
  Dortmund: "דורטמונד",
  "RB Leipzig": "לייפציג",
  Stuttgart: "שטוטגרט",
  Inter: "אינטר",
  Napoli: "נאפולי",
  Roma: "רומא",
  "Como 1907": "קומו",
  Porto: "פורטו",
  "Sporting CP": "ספורטינג ליסבון",
  "Sporting Gijón": "ספורטינג חיחון",
  PSV: "פ.ס.וו איינדהובן",
  Feyenoord: "פיינורד",
  "Club Brugge": "קלאב ברוז׳",
  Galatasaray: "גלאטסראיי",
  "Fenerbahçe": "פנרבחצ׳ה",
  Shaktar: "שחטאר דונייצק",
  "PAE AEK": "אא״ק אתונה",
  "Slavia Praha": "סלביה פראג",
  "Sl. Bratislava": "סלובן ברטיסלבה",
  LASK: "לאסק לינץ",
  "Bodø/Glimt": "בודו/גלימט",
  Viking: "ויקינג",
  "Sabah FK": "סבאח",
};

export const POINTS_FOR = { W: 3, D: 1, L: 0 } as const;

/** How long each stripe stays on screen when the season replays. */
export const REPLAY_STEP_MS = 240;

/** Includes the season, so last season's picks are never read back. */
export const ENDING_PICKS_STORAGE_KEY = "barca-brain:ending-picks:2026";

export const POSITION_LABELS = {
  GK: "Goalkeeper",
  DF: "Defender",
  MF: "Midfielder",
  FW: "Forward",
} as const;

/** Roughly a match with stoppages and half-time, for calendar entries. */
export const MATCH_LENGTH_MINUTES = 115;

/** The opponent's name, as the data provider spells it, that turns a match into El Clásico. */
export const CLASICO_RIVAL = "Real Madrid";

/** Remembers, for this visit only, that the intro has already played. */
export const INTRO_STORAGE_KEY = "barca-brain:intro";

/** Remembers the visitor's language in this browser. Read before the first paint as well. */
export const LANGUAGE_STORAGE_KEY = "barca-brain:language";

/**
 * The language a first-time visitor gets, before they choose one. Hebrew, because the app is
 * launched in Israel: a fan arriving from the Hebrew ad must land in Hebrew. Anyone who picks
 * English keeps English, since their choice is saved under LANGUAGE_STORAGE_KEY.
 * Must be one of LANGUAGES in src/i18n/dictionary.ts (a test checks this).
 */
export const DEFAULT_LANGUAGE = "he";

/**
 * The official club, linked from the foot of every page so the app sits inside the wider Barça
 * world. Checked on 2026-11-09; the club has no Hebrew site, so every language gets English.
 */
export const CLUB_LINKS = [
  { id: "site", href: "https://www.fcbarcelona.com/en/" },
  { id: "tickets", href: "https://www.fcbarcelona.com/en/tickets" },
  { id: "shop", href: "https://store.fcbarcelona.com/" },
  { id: "video", href: "https://www.youtube.com/@fcbarcelona" },
] as const;

/**
 * The photo behind the dark loading screen, chosen by Daniel. Its size (680 by 1209) is repeated in premium.css,
 * which stands its bottom edge on the bottom of the screen.
 */
// TODO(debt): loader photo has no known author or licence, so it is not on the credits page — Daniel supplied it — confirm the right to use it and credit it, or replace it
export const LOADER_PHOTO_URL = "/images/loader-corner.webp";
