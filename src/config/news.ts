// Where the news comes from and how it is handled. Change these here, never in logic.

import { MOMENTS } from "./moments";

export const PRESS_SIDES = ["barcelona", "madrid", "national", "english", "israel", "official"] as const;
export type PressSide = (typeof PRESS_SIDES)[number];

/**
 * The news page has two editions, each its own section: the world's press, and Israel's own.
 * The club's own news belongs to the world edition. Add an edition here and give it a tab label.
 */
export const NEWS_EDITIONS = {
  world: ["barcelona", "madrid", "national", "english", "official"],
  israel: ["israel"],
} as const satisfies Record<string, readonly PressSide[]>;
export type NewsEdition = keyof typeof NEWS_EDITIONS;
export const NEWS_EDITION_IDS = Object.keys(NEWS_EDITIONS) as NewsEdition[];
/** Whose news comes first, by the reader's language: Israel's in Hebrew, the world's in English. */
export const NEWS_EDITION_BY_LANGUAGE = {
  he: "israel",
  en: "world",
} as const satisfies Record<string, NewsEdition>;

export type NewsLanguage = "es" | "en" | "he";

/**
 * Articles are translated and grouped into stories. Videos, fan threads and podcast episodes
 * are shown as they are.
 */
export type FeedKind = "article" | "video" | "fan" | "podcast";

export type NewsFeed = {
  id: string;
  url: string;
  /** RSS for news sites and podcasts; Atom for YouTube and Reddit. */
  format: "rss" | "atom";
  kind: FeedKind;
  language: NewsLanguage;
  /** Null when each item names its own outlet, as Google News does. */
  outlet: string | null;
  /** False for general football feeds, whose items are filtered by BARCA_KEYWORDS. */
  barcaOnly: boolean;
  /** Set on a search for one journalist's reporting: every item it finds credits them. */
  scoopBy?: ScoopJournalist;
  /** Headlines to leave out of this feed: adverts, or posts that arrive through another feed. */
  skip?: RegExp;
};

// Marca's own feed is left out on purpose: it stopped updating in June 2025.
// Sport's refuses feed readers. Both still arrive through Google News.
export const NEWS_FEEDS: NewsFeed[] = [
  {
    id: "mundo-deportivo",
    format: "rss",
    kind: "article",
    language: "es",
    url: "https://www.mundodeportivo.com/rss/futbol/fc-barcelona.xml",
    outlet: "Mundo Deportivo",
    barcaOnly: true,
  },
  {
    id: "la-vanguardia",
    format: "rss",
    kind: "article",
    language: "es",
    url: "https://www.lavanguardia.com/rss/deportes/fc-barcelona.xml",
    outlet: "La Vanguardia",
    barcaOnly: true,
  },
  {
    id: "google-news-es",
    format: "rss",
    kind: "article",
    language: "es",
    url: "https://news.google.com/rss/search?q=%22FC+Barcelona%22+OR+Bar%C3%A7a+when:2d&hl=es&gl=ES&ceid=ES:es",
    outlet: null,
    barcaOnly: true,
  },
  {
    id: "as",
    format: "rss",
    kind: "article",
    language: "es",
    url: "https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/primera/",
    outlet: "Diario AS",
    barcaOnly: false,
  },
  {
    id: "el-pais",
    format: "rss",
    kind: "article",
    language: "es",
    url: "https://feeds.elpais.com/mrss-s/list/ep/site/elpais.com/section/deportes/subsection/futbol",
    outlet: "El País",
    barcaOnly: false,
  },
  {
    id: "el-mundo",
    format: "rss",
    kind: "article",
    language: "es",
    url: "https://www.elmundo.es/rss/deportes/futbol.xml",
    outlet: "El Mundo",
    barcaOnly: false,
  },
  // English-language press. General football feeds are filtered down to Barça.
  {
    id: "guardian",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://www.theguardian.com/football/barcelona/rss",
    outlet: "The Guardian",
    barcaOnly: true,
  },
  {
    id: "bbc",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://feeds.bbci.co.uk/sport/football/teams/barcelona/rss.xml",
    outlet: "BBC Sport",
    barcaOnly: true,
  },
  {
    id: "espn",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://www.espn.com/espn/rss/soccer/news",
    outlet: "ESPN",
    barcaOnly: false,
  },
  {
    id: "barca-blaugranes",
    format: "atom",
    kind: "article",
    language: "en",
    url: "https://www.barcablaugranes.com/rss/index.xml",
    outlet: "Barça Blaugranes",
    barcaOnly: true,
  },
  {
    id: "barca-universal",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://barcauniversal.com/feed/",
    outlet: "Barça Universal",
    barcaOnly: true,
  },
  {
    id: "google-news-en",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://news.google.com/rss/search?q=%22FC+Barcelona%22+when:2d&hl=en-GB&gl=GB&ceid=GB:en",
    outlet: null,
    barcaOnly: true,
  },
  // The club's own announcements and The Athletic have no feed, so each gets its own search: in the
  // general search above they compete for 100 places with everyone else.
  {
    id: "google-news-club",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://news.google.com/rss/search?q=site:fcbarcelona.com/en/football+when:3d&hl=en-GB&gl=GB&ceid=GB:en",
    outlet: null,
    barcaOnly: true,
  },
  {
    id: "google-news-athletic",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://news.google.com/rss/search?q=site:nytimes.com/athletic+Barcelona+when:3d&hl=en-GB&gl=GB&ceid=GB:en",
    outlet: null,
    barcaOnly: false,
  },
  // X is paid, so the big transfer journalists arrive through the outlets reporting their posts.
  // Their searches also return other clubs' stories, so these are filtered down to Barça.
  {
    id: "google-news-romano",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://news.google.com/rss/search?q=Barcelona+%22Fabrizio+Romano%22+when:3d&hl=en-GB&gl=GB&ceid=GB:en",
    outlet: null,
    barcaOnly: false,
    scoopBy: "romano",
  },
  {
    id: "google-news-ornstein",
    format: "rss",
    kind: "article",
    language: "en",
    url: "https://news.google.com/rss/search?q=Barcelona+Ornstein+when:3d&hl=en-GB&gl=GB&ceid=GB:en",
    outlet: null,
    barcaOnly: false,
    scoopBy: "ornstein",
  },
  // The Israeli press, in Hebrew. Sport5, Sport1 (ספורט 1), Israel Hayom and Maariv have no
  // working feed of their own, so they arrive through Google News. Walla's feed is its Spanish
  // league section; ONE and ynet are whole sports sections, filtered down to Barça.
  // Google News must be asked with "he": the old code "iw" returns one item instead of ~40.
  // The search covers both spellings: ברצלונה (the press) and בארסה (the fans).
  {
    id: "google-news-he",
    format: "rss",
    kind: "article",
    language: "he",
    url: "https://news.google.com/rss/search?q=%28%D7%91%D7%A8%D7%A6%D7%9C%D7%95%D7%A0%D7%94+OR+%D7%91%D7%90%D7%A8%D7%A1%D7%94%29+when:2d&hl=he&gl=IL&ceid=IL:he",
    outlet: null,
    barcaOnly: false,
  },
  // Barça Mania, the club's official supporters' club in Israel: match reports, analysis,
  // interviews and history, in Hebrew. Its podcast episodes ("פרק 210: ...") come in through the
  // podcast feed below, and its shopping guides are adverts, so both are skipped here.
  {
    id: "barcamania-site",
    format: "rss",
    kind: "article",
    language: "he",
    url: "https://www.barcamania.co.il/feed/",
    outlet: "בארסה מאניה",
    barcaOnly: true,
    skip: /^פרק \d+|^מדריך:/,
  },
  {
    id: "one",
    format: "rss",
    kind: "article",
    language: "he",
    url: "https://www.one.co.il/rss/",
    outlet: "ONE",
    barcaOnly: false,
  },
  {
    id: "walla-spain",
    format: "rss",
    kind: "article",
    language: "he",
    url: "https://rss.walla.co.il/feed/162",
    outlet: "וואלה ספורט",
    barcaOnly: false,
  },
  {
    id: "ynet-sport",
    format: "rss",
    kind: "article",
    language: "he",
    url: "https://www.ynet.co.il/Integration/StoryRss3.xml",
    outlet: "ynet",
    barcaOnly: false,
  },
  // Israeli Barça podcasts, played on the page. Both post about once a week.
  {
    id: "barcamania",
    format: "rss",
    kind: "podcast",
    language: "he",
    url: "https://feeds.castos.com/wxwzr",
    outlet: "בארסה מאניה",
    barcaOnly: true,
  },
  {
    id: "one-podcast-barcelona",
    format: "rss",
    kind: "podcast",
    language: "he",
    url: "https://www.omnycontent.com/d/playlist/ae6ed7c5-9419-4a64-8b67-ae6e00cf868a/eaeeac36-e9fb-4b90-8a29-ae7b0066b1d3/13614d0f-cd49-4322-b5e0-ae7b00671433/podcast.rss",
    outlet: "ONE Podcasts",
    barcaOnly: true,
  },
  // The club's own videos, played on the page through YouTube's embed.
  {
    id: "fcb-youtube",
    format: "atom",
    kind: "video",
    language: "en",
    url: "https://www.youtube.com/feeds/videos.xml?user=fcbarcelona",
    outlet: "FC Barcelona",
    barcaOnly: true,
  },
  // What the fans are talking about.
  {
    id: "reddit-barca",
    format: "atom",
    kind: "fan",
    language: "en",
    url: "https://www.reddit.com/r/Barca/hot/.rss",
    outlet: "r/Barca",
    barcaOnly: true,
  },
];

export const BARCA_KEYWORDS =
  /bar[cç]a|barcelona|blaugrana|azulgrana|cul[eé]s?\b|ברצלונה|בארסה|ברסה|בלאוגרנה|קאמפ נואו/i;

/**
 * The Israeli press covers Barcelona's basketball team at least as much as the football one
 * (Euroleague, Israeli players), and both are just "ברצלונה". These words, or a basketball-size
 * score such as 83:108, mean the item is not about football. Hebrew feeds only.
 */
export const NOT_FOOTBALL_HE =
  /כדורסל|יורוליג|יורוקאפ|\bNBA\b|\bACB\b|ריבאונד|אסיסטים|שלשות|כדוריד|פוטסל|(?:[5-9]\d|1\d\d)[:\-–](?:[5-9]\d|1\d\d)/i;

/**
 * Barça plays other sports under the same name, and a basketball preview read as a football story is
 * simply false to our readers. These words, in Spanish, Catalan or English, mean it is not football.
 * A basketball report often names only the opponent or the arena, so those are listed too.
 */
export const OTHER_SPORT =
  /baloncesto|b[aà]squet|basketball|euroliga|euroleague|balonmano|handball|handbol|hockey|hoquei|futsal|f[uú]tbol sala|unicaja|baskonia|joventut (?:de )?badalona|breog[aá]n|baxi manresa|morabanc|san pablo burgos|burgos\b[^.]*\bcoliseum|\bacb\b|pívot\b|\bg[- ]league\b/i;

/**
 * A headline about a basketball player often names only the player ("Dainja confirma su fichaje por
 * el Barça"), so no sport word can catch it. The first-team squad and coach as listed on
 * fcbarcelona.com on 14 Dec 2026, plus signings reported since. Surnames a footballer or a club
 * figure could share (Martin, Parra, Núñez, Gibson, Robinson) are left out on purpose.
 */
// TODO(debt): basketball names are a hand-kept list — the press does not say the sport in a headline — have the model confirm a football player for headline-only signings
export const BARCA_BASKETBALL_NAMES =
  /\b(?:dainja|punter|brizuela|umude|nkamhoua|evbuomwan|makoundou|balcerowski|nebo|sekuli[cć])(?!\p{L})/iu;

/** Daily link round-ups and site front pages that a search brings in as if they were reports. */
export const NOT_A_STORY =
  /^fc barcelona news: \d{1,2} \p{L}+ \d{4}|^página oficial del fc barcelona|^fc barcelona official (?:web ?site|channel)/iu;

/**
 * The women's team, in words that mean the team and nothing else ("women's handbag" is not it). The
 * press files its matches beside the men's, under the same club name.
 */
export const WOMENS_TEAM =
  /femen(?:í|i|ino|ina)?(?!\p{L})|liga ?f(?!\p{L})|women['’]s (?:team|football|champions|league|side)|(?:bar[cç]a|barcelona) women/iu;
/** The one mark specific enough to trust in a single report's summary, where a passing "women" is not. */
export const WOMENS_LEAGUE = /liga ?f(?!\p{L})/iu;
/** The mark put in front of a headline about the women's team that does not say so itself. */
export const WOMENS_PREFIX = "Barça Women: ";

/** Spanish football press leans by city, which is worth knowing when reading it. */
export const OUTLET_SIDES: Record<string, PressSide> = {
  "FC Barcelona": "official",
  "Mundo Deportivo": "barcelona",
  SPORT: "barcelona",
  "El Periódico": "barcelona",
  "Crónica Global": "barcelona",
  "La Vanguardia": "barcelona",
  RAC1: "barcelona",
  MARCA: "madrid",
  "Diario AS": "madrid",
  ABC: "madrid",
  "The Guardian": "english",
  "BBC Sport": "english",
  "BBC": "english",
  ESPN: "english",
  "Barça Blaugranes": "english",
  "Barça Universal": "english",
  "The Athletic": "english",
  "The New York Times": "english",
  "Sky Sports": "english",
  "The Independent": "english",
  "The Telegraph": "english",
  "GOAL": "english",
  "Football España": "english",
  "Football Italia": "english",
  ONE: "israel",
  "ONE Podcasts": "israel",
  "בארסה מאניה": "israel",
  "ספורט 1": "israel",
  Sport5: "israel",
  "ערוץ הספורט": "israel",
  "וואלה ספורט": "israel",
  "וואלה": "israel",
  ynet: "israel",
  "היום": "israel",
  "ישראל היום": "israel",
  "מעריב": "israel",
  "הארץ": "israel",
  "כאן": "israel",
};

/** Journalists whose scoops get their own badge. Matched in the headline and summary. */
export const SCOOP_JOURNALISTS = [
  { id: "romano", name: "Fabrizio Romano", pattern: /fabrizio romano|\bromano\b|here we go/i },
  { id: "ornstein", name: "David Ornstein", pattern: /ornstein/i },
] as const;
export type ScoopJournalist = (typeof SCOOP_JOURNALISTS)[number]["id"];

/** One outlet that arrives under several names, and the one name we show and count it by. */
export const OUTLET_ALIASES: Partial<Record<string, string>> = {
  "FC Barcelona Website": "FC Barcelona",
  "Official FC Barcelona Website": "FC Barcelona",
  "FC Barcelona Official Website": "FC Barcelona",
  "Barca Blaugranes": "Barça Blaugranes",
  "Barca Universal": "Barça Universal",
  "EL PAÍS": "El País",
  "20Minutos": "20 Minutos",
  "LALIGA official website": "LALIGA",
  YNET: "ynet",
};

/** Pinned fan threads that are always there and say nothing new. */
export const FAN_THREAD_SKIP = /open thread|daily discussion|weekly|megathread|rules/i;

/**
 * Outlets a Google News search may bring in. Searches also return spam sites, machine-translated
 * copies and gossip mills (cwibc.co.id, Vietnam.vn, Fichajes.com), and a new one appears every
 * week, so a list of what to block could never keep up: anything not named here is dropped. A
 * feed of our own (an outlet set on the feed) is always trusted. Names match whatever the accents,
 * capitals or spaces ("Barca Universal" is "Barça Universal"). The news job reports each outlet it
 * dropped, so one that deserves a place can be added here.
 *
 * Left out on purpose (2026-12-08): tabloids and rumour sites (The Sun, Daily Mail, TEAMtalk,
 * El Nacional.cat, OkDiario), and sites that repost others (Yahoo, OneFootball). A story ranks by how
 * many outlets run it, so a repost would count one report twice.
 */
const SEARCH_OUTLETS = [
  // Spain and Catalonia
  "Mundo Deportivo", "SPORT", "Diario AS", "AS", "MARCA", "El País", "EL PAÍS", "El Mundo",
  "La Vanguardia", "El Periódico", "Crónica Global", "Diari ARA", "Ara",
  "RAC1", "Catalunya Ràdio", "3Cat", "TV3", "Cadena SER", "COPE", "Onda Cero", "RTVE.es", "RTVE",
  "Europa Press", "EFE", "Agencia EFE", "ABC", "El Español",
  "El Confidencial", "20minutos", "La Razón", "Relevo", "Relevo Deportes",
  "Estadio Deportivo", "Superdeporte", "DAZN", "Movistar Plus+", "Eurosport", "Goal.com",
  "Sports Illustrated", "DXT Campeón", "La Opinión A Coruña", "La Voz de Galicia",
  "Riazor.org", "La Provincia", "LALIGA official website",
  "LaLiga", "RC Deportivo", "Página oficial del Atlético de Madrid", "Club Atlético de Madrid",
  "Infobae", "El Correo", "Levante-EMV", "Diario de Sevilla", "ESPN Deportes",
  "EFE - Agencia de noticias", "El Periódico de España", "Faro de Vigo", "heraldo.es",
  "Diario de Mallorca", "Segre.com", "El Món", "elDiario.es", "LaSexta", "Antena 3 Noticias",
  "El Economista", "Las Provincias", "Información", "TUDN", "Diario Córdoba", "Deia",
  "Noticias de Navarra", "El Diario Vasco", "La Opinión de Málaga", "Canarias7",
  "Diario de Navarra", "Real Madrid CF | Web Oficial", "Athletic Club", "Villarreal CF",
  "RCD Espanyol", "Levante UD", "Deportivo de La Coruña", "RFEF", "Liga F", "Catalan News",
  "la Repubblica",
  // The club itself
  "FC Barcelona", "FC Barcelona Website", "Official FC Barcelona Website",
  "FC Barcelona Official Website",
  // English
  "The Athletic", "The New York Times", "BBC Sport", "BBC", "The Guardian", "ESPN", "Reuters",
  "Associated Press", "AP News", "Sky Sports", "The Independent", "The Telegraph",
  "Evening Standard", "TNT Sports", "CBS Sports",
  "Fox Sports", "beIN SPORTS", "GOAL", "Football España", "Football Italia",
  "Get Spanish Football News", "Barça Universal", "Barça Blaugranes", "Barca Blaugranes",
  "Into the Calderon", "WhoScored.com",
  "Forbes", "The Straits Times", "UEFA.com", "UEFA", "FIFA",
  "FourFourTwo", "The Times", "Bleacher Report", "Al Jazeera", "France 24",
  "USA Today", "Euronews.com", "i24NEWS",
  "The Jerusalem Post", "CNA", "RTE.ie", "MLSsoccer.com", "TSN", "Managing Madrid",
  // Israel
  "ONE", "Sport5", "ספורט 5", "ספורט 1", "ערוץ הספורט", "וואלה ספורט", "וואלה", "ynet",
  "היום", "ישראל היום", "מעריב", "הארץ", "כאן", "mako", "חדשות 12", "C14", "בארסה מאניה",
];

/** Every outlet the news job keeps: our own feeds' outlets, plus the searched ones above. */
export const TRUSTED_OUTLETS: readonly string[] = [
  ...NEWS_FEEDS.flatMap((feed) => (feed.outlet ? [feed.outlet] : [])),
  ...SEARCH_OUTLETS,
];

/**
 * Read first when a run cannot read everything: the club, news agencies, and outlets with their own
 * Barça reporters and editors. Exact names as stored. The rest follow, newest first.
 */
export const NEWS_READ_FIRST = [
  "FC Barcelona", "FC Barcelona Website", "Official FC Barcelona Website",
  "FC Barcelona Official Website", "UEFA.com", "The Athletic", "The New York Times", "BBC Sport",
  "BBC", "The Guardian", "ESPN", "Reuters", "Associated Press", "AP News", "Sky Sports", "El País",
  "EL PAÍS", "La Vanguardia", "El Periódico", "Diari ARA", "Cadena SER", "RAC1", "COPE", "RTVE.es",
  "Europa Press", "EFE - Agencia de noticias", "MARCA", "Diario AS",
];

/**
 * Who a story's byline names first ("The Athletic and 6 more") when several outlets ran it: the
 * club, then the best-known names. Anyone not listed follows, newest first.
 */
export const NEWS_BYLINE_ORDER = [
  "FC Barcelona", "FC Barcelona Website", "The Athletic", "The New York Times", "BBC Sport",
  "The Guardian", "ESPN", "Reuters", "Mundo Deportivo", "SPORT", "MARCA", "Diario AS", "El País", "La Vanguardia",
  "Cadena SER", "RAC1", "COPE", "Sky Sports", "ONE", "Sport5", "ספורט 1", "ynet",
  "וואלה ספורט",
];

/**
 * Merging labels of one story: the job shows the model this many of the newest topics, each with
 * a few of its headlines, and asks which are the same story.
 */
export const NEWS_TOPIC_CHECK_LIMIT = 80;
export const NEWS_TOPIC_CHECK_HEADLINES = 3;

export const NEWS_USER_AGENT = "BarcaBrain/0.1 (https://github.com/ChefBoyNun00/barca-brain)";
export const NEWS_REQUEST_TIMEOUT_MS = 15_000;
export const NEWS_SNIPPET_MAX_CHARS = 500;
/**
 * Feed photos from these hosts are tracking pixels or ad beacons, not pictures (El Mundo's feed
 * puts one where a photo would be). Add a host here if a beacon ever shows up on the page.
 */
export const NEWS_IMAGE_BLOCKED_HOSTS = ["imrworldwide.com", "doubleclick.net", "feedburner.com", "pixel.wp.com"];
/** Longer than this and it is not a photo address we want in our database. */
export const NEWS_IMAGE_URL_MAX_CHARS = 1_000;

/**
 * Photo addresses that are an outlet's stand-in, not a photo of the story: Mundo Deportivo sends
 * the same collage (".../images/default.jpg") on half its items. Matched anywhere in the address.
 */
export const NEWS_PHOTO_PLACEHOLDERS = [
  /\/default\.(jpe?g|png|webp)/i,
  /placeholder/i,
  /no[-_]?image/i,
  /\blogo\b/i,
];
/**
 * Some feeds send a thumbnail when the same address serves a big photo too. Each rule swaps the
 * small size in the address for a large one (BBC: 240px → 976px; Walla: 300px → 1200px).
 */
export const NEWS_PHOTO_UPSIZE: { match: RegExp; replace: string }[] = [
  { match: /(ichef\.bbci\.co\.uk\/ace\/standard\/)\d+\//, replace: "$1976/" },
  { match: /(images\.wcdn\.co\.il\/[^/]*\bw_)\d+/, replace: "$11200" },
];
/** Narrower than this (when the address says its width) and a photo looks soft on a big card. */
export const NEWS_PHOTO_MIN_WIDTH = 600;
/** A photo filed under a month this many days before the story is a reused file photo. */
export const NEWS_PHOTO_STALE_DAYS = 31;

/** Older items are ignored, so a feed that freezes can never pass old news off as new. */
export const NEWS_MAX_AGE_DAYS = 3;
/** Podcasts post weekly, so an episode stays worth hearing for longer than a headline. */
export const PODCAST_MAX_AGE_DAYS = 21;
export const NEWS_KEEP_DAYS = 30;
/**
 * The daily health check fails (and GitHub emails Daniel) when the newest article read is older
 * than this, or an article has waited this long for its translation: the timer or Claude stopped.
 * Longer than the planned night pause (last run 23:23, first run 06:23 in Israel), or every quiet
 * night would send a false warning.
 */
export const NEWS_STALE_AFTER_HOURS = 8;
export const NEWS_TRANSLATE_BATCH_SIZE = 15;
// English feeds roughly double what each run reads.
export const NEWS_TRANSLATE_PER_RUN = 90;
export const NEWS_RECENT_TOPICS_LIMIT = 40;

/** Labels the model can still reach for, which must never merge unrelated stories. */
export const NEWS_CATCH_ALL_TOPICS = ["other", "general", "news", "misc"];

/**
 * A story is worth writing when at least this many outlets ran it and their reports hold this much
 * text between them. One outlet's lone headline ("X has made a big decision") says nothing a story
 * could be made of, and what nobody else picks up is rarely worth a reader's time.
 */
export const NEWS_STORY_MIN_OUTLETS = 2;
/** More than one outlet's description can hold (they are cut at 500), so two reports say something. */
export const NEWS_STORY_MIN_SOURCE_CHARS = 550;

/** Full write-ups per run, biggest stories first, so cost stays bounded. */
export const NEWS_STORIES_PER_RUN = 12;

/**
 * The Hebrew pass, for readers in Israel. Headlines go in batches like the translation step.
 * The first run after launch catches up on the backlog; after that only new items need it.
 */
export const HEBREW_HEADLINES_PER_RUN = 150;
export const HEBREW_BATCH_SIZE = 25;
export const HEBREW_STORIES_PER_RUN = 20;
/**
 * A write-up whose Hebrew keeps being refused is tried again every run for this long after it was
 * written, then stays in English until new coverage rewrites it. Otherwise one stubborn story would be
 * paid for hourly until it is deleted. Headlines stop by themselves after NEWS_MAX_AGE_DAYS.
 */
export const HEBREW_STORY_RETRY_HOURS = 24;
/** The most coverage one write-up is written from. */
export const NEWS_STORY_SOURCES_LIMIT = 25;

/** One briefing a day, written by the first news run after this hour in Israel: ready for the morning. */
export const BRIEFING_FROM_HOUR = 6;
export const BRIEFING_WINDOW_HOURS = 24;
export const BRIEFING_MIN_STORIES = 3;
export const BRIEFING_MAX_STORIES = 30;
/** Reports read per story: enough to tell it, and one big story cannot crowd out the rest. */
export const BRIEFING_REPORTS_PER_STORY = 3;

export const NEWS_PAGE_LIMIT = 120;
/**
 * The news page lists stories whose coverage is at most this many days old. Longer than
 * NEWS_MAX_AGE_DAYS, so a short stop of the news job thins the page out instead of emptying it.
 */
export const NEWS_LISTED_DAYS = 5;
/** Enough articles for every written story in those days: one big match alone can have over 200. */
export const NEWS_LISTED_ARTICLES_LIMIT = 500;
export const HOME_STORIES_LIMIT = 3;

/**
 * Heat is how many outlets are running a story, halved for every this-many hours since the
 * latest of them. So a story everyone is still writing about beats a big one from yesterday.
 */
export const NEWS_HEAT_HALF_LIFE_HOURS = 12;
export const NEWS_RELATED_LIMIT = 4;
/** High enough to hold a big match's whole coverage (227 reports so far), so no outlet goes uncounted. */
export const STORY_PAGE_SOURCES_LIMIT = 400;
/** A story with no write-up yet shows the newest reports instead, at most this many. */
export const STORY_PAGE_REPORTS_SHOWN = 40;
/** A story page lists this many outlets; the rest open with one tap. */
export const STORY_PAGE_OUTLETS_SHOWN = 6;
/**
 * Show the "In brief" box on the news page? Off since 2026-12-06: it repeated the headlines right
 * above it. The news job still writes the briefing, so turning this on brings the box straight back.
 */
export const NEWS_SHOW_BRIEF = false;
/**
 * The briefing only shows while it is this fresh; older, it would describe old news. A little over a
 * day, so yesterday's stays up until this morning's is written, even if a run or two fails.
 */
export const NEWS_BRIEFING_FRESH_HOURS = 30;
/**
 * Whether stories show the newspapers' own photos. Off since 27 December 2026: nobody gave us
 * permission, and photo agencies sue over exactly this. Free-licence club photos show instead.
 * Turn it on only with written permission from the outlets; the privacy, terms and credits pages
 * change their wording with it.
 */
export const OUTLET_PHOTOS_SHOWN: boolean = false;
/** The lead story is chosen from this many of the most important ones (firm news with a photo). */
export const NEWS_LEAD_CANDIDATES = 5;
/** The news page opens with this many stories; the rest wait behind "More stories".
 *  The lead, the numbered top stories, the topic cards, then "Latest". */
export const NEWS_FIRST_STORIES = 12;
/** How many stories follow the lead in the numbered "Top stories" list. */
export const NEWS_TOP_STORIES = 4;
/** A topic gets a card of its own (one large story, the rest as rows) from this many stories. */
export const NEWS_SECTION_MIN_STORIES = 2;
/** The most stories in one topic card. */
export const NEWS_SECTION_STORIES = 3;
/** "Latest" always opens with at least this many rows: topic cards that would leave fewer are skipped. */
export const NEWS_LATEST_MIN_STORIES = 2;
/** Key facts from the write-up shown on the lead story. */
export const NEWS_LEAD_KEY_POINTS = 3;
/** How many headlines run past in the ticker, newest first. */
export const NEWS_TICKER_STORIES = 8;
/** The ticker says "Breaking" only while its newest story is this fresh; otherwise "Latest". */
export const NEWS_BREAKING_HOURS = 2;
/** Most players shown in "Players in the news", and the fewest worth a section of their own. */
export const NEWS_FACES_LIMIT = 8;
export const NEWS_FACES_MIN = 2;
/** Where the browser remembers the last visit, to say what is new since. Two times, nothing else. */
export const NEWS_VISIT_STORAGE_KEY = "barca-brain:news-visit";
/** Coming back within this long is still the same visit, so a reload does not clear what is new. */
export const NEWS_VISIT_GAP_MINUTES = 30;
/** Our own photo behind a lead story that has none, by what the story is about. */
export const NEWS_STAGE_MOMENTS = {
  match: MOMENTS.campNouNight,
  transfers: MOMENTS.campNouOutside,
  club: MOMENTS.senyeraMosaic,
  injuries: MOMENTS.campNouBowl,
  other: MOMENTS.canaletes,
} as const;
/**
 * Stories written before this moment are written again by the news job while they are still on the
 * page, so a change to the writing style reaches them too. Move it to the moment new story prompts go
 * live. Never a future time: every run until then would rewrite, and pay for, the same stories.
 */
export const NEWS_STYLE_SINCE = new Date("2026-12-06T17:28:00Z");
/** Today's top stories shown on the home page, before "All the news". */
export const HOME_NEWS_STORIES = 3;
/** Home's top story is the one most outlets ran in these hours, out of this many leading stories. */
export const HOME_TOP_STORY_HOURS = 24;
export const HOME_TOP_STORY_CANDIDATES = 10;
/** Key facts shown under it. */
export const HOME_TOP_STORY_FACTS = 3;
/**
 * A story is listed only once it has a write-up that tells the reader something: at least this many
 * characters of English text (about 60 words). Anything less is the headline said twice.
 */
export const NEWS_STORY_MIN_CHARS = 350;
/** How many stories the page holds at most, counting the ones behind "More stories". */
export const NEWS_READER_LIMIT = 18;
export const PLAYER_STORIES_LIMIT = 3;

/** "Run workflow" with an empty topic box: how many fresh articles are read, and stories written. */
export const NEWS_PICK_ARTICLES = 15;
export const NEWS_PICK_STORIES = 1;
/**
 * The hourly run stops writing stories at this many in 24 hours; headlines still come in. A story
 * asked for by typing words is never held back by it.
 */
export const NEWS_STORIES_PER_DAY = 8;
