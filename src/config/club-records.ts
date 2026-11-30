// Club records for the Insights page, written by hand, English and Hebrew side by side.
// Daniel: add, fix or remove a record by editing this list. Keep it to facts you could source,
// and to records that cannot quietly go out of date (a count "so far" can, a season's total cannot).
// The Hebrew was written by Claude, not a native speaker: please read it before sharing widely.

export type ClubRecord = {
  id: string;
  /** The big number. Kept as text, so "2009" or "6–2" read as they should. */
  figure: string;
  en: { label: string; detail: string };
  he: { label: string; detail: string };
  /** "memory" means written from memory on 2026-11-30: please confirm against a source. */
  confidence: "checked" | "memory";
};

export const CLUB_RECORDS: readonly ClubRecord[] = [
  {
    id: "messi-goals",
    figure: "672",
    en: {
      label: "Messi's goals for the club",
      detail: "In 778 official matches, 2004 to 2021. Nobody has scored more for Barça, or played more.",
    },
    he: {
      label: "השערים של מסי במדי המועדון",
      detail: "ב־778 משחקים רשמיים, 2004 עד 2021. אף אחד לא כבש יותר בשביל ברסה, ואף אחד לא שיחק יותר.",
    },
    confidence: "memory",
  },
  {
    id: "sextuple",
    figure: "6",
    en: {
      label: "Trophies in 2009",
      detail:
        "League, Copa del Rey, Champions League, Spanish Super Cup, UEFA Super Cup and Club World Cup: the first club to win all six in one year.",
    },
    he: {
      label: "תארים בשנת 2009",
      detail:
        "אליפות, גביע המלך, ליגת האלופות, סופר קאפ ספרדי, סופר קאפ אירופי ומונדיאל הקבוצות: המועדון הראשון שזכה בכל השישה בשנה אחת.",
    },
    confidence: "memory",
  },
  {
    id: "first-treble",
    figure: "2009",
    en: {
      label: "Spain's first treble",
      detail: "League, cup and European Cup in one season, 2008–09, Guardiola's first as coach. Won again in 2014–15.",
    },
    he: {
      label: "הטרבל הספרדי הראשון",
      detail: "אליפות, גביע וגביע אירופה בעונה אחת, ⁦2008–09⁩, העונה הראשונה של גוארדיולה כמאמן. ושוב ב־⁦2014–15⁩.",
    },
    confidence: "memory",
  },
  {
    id: "hundred-points",
    figure: "100",
    en: {
      label: "League points in 2012–13",
      detail: "Tito Vilanova's side equalled the La Liga record for a season.",
    },
    he: {
      label: "נקודות בליגה ב־⁦2012–13⁩",
      detail: "הקבוצה של טיטו וילנובה השוותה את שיא הנקודות של לה ליגה לעונה אחת.",
    },
    confidence: "memory",
  },
  {
    id: "unbeaten-run",
    figure: "43",
    en: {
      label: "League matches unbeaten in a row",
      detail: "From April 2017 until a 5–4 defeat at Levante in May 2018, a La Liga record at the time.",
    },
    he: {
      label: "משחקי ליגה ברצף ללא הפסד",
      detail: "מאפריל 2017 ועד הפסד ⁦5–4⁩ ללבאנטה במאי 2018, שיא של לה ליגה באותה עת.",
    },
    confidence: "memory",
  },
  {
    id: "msn",
    figure: "122",
    en: {
      label: "Goals by Messi, Suárez and Neymar",
      detail: "In 2014–15 alone, the season of the second treble.",
    },
    he: {
      label: "שערים של מסי, סוארס וניימאר",
      detail: "בעונת ⁦2014–15⁩ לבדה, עונת הטרבל השני.",
    },
    confidence: "memory",
  },
  {
    id: "dream-team",
    figure: "4",
    en: {
      label: "League titles in a row",
      detail: "Johan Cruyff's Dream Team, 1991 to 1994.",
    },
    he: {
      label: "אליפויות ברצף",
      detail: "קבוצת החלומות של יוהאן קרויף, 1991 עד 1994.",
    },
    confidence: "memory",
  },
  {
    id: "ballon-dor-2010",
    figure: "3",
    en: {
      label: "La Masia graduates on one Ballon d'Or podium",
      detail: "Messi, Iniesta and Xavi, first, second and third in 2010.",
    },
    he: {
      label: "בוגרי לה מאסיה על פודיום אחד של כדור הזהב",
      detail: "מסי, אינייסטה וצ'אבי, ראשון, שני ושלישי ב־2010.",
    },
    confidence: "memory",
  },
];
