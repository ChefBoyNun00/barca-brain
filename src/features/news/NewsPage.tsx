import { connection } from "next/server";
import {
  NEWS_BRIEFING_FRESH_HOURS,
  NEWS_FIRST_STORIES,
  NEWS_READER_LIMIT,
  NEWS_SHOW_BRIEF,
} from "@/config/news";
import type { NewsBriefing } from "@/domain/news";
import type { Language } from "@/i18n/dictionary";
import { ByLanguage } from "@/i18n/language";
import { EditionSwitch } from "./EditionSwitch";
import { TitleRaceStrip } from "./TitleRaceStrip";
import { getNewsData } from "./get-news-data";
import { chooseNewsEdition } from "./news-edition";
import { InBrief } from "./InBrief";
import { NewsEmpty } from "./NewsEmpty";
import { NewsFront } from "./NewsFront";
import { NewsTable } from "./NewsTable";
import { orderForReader } from "./stories";

type NewsPageProps = { searchParams: Promise<{ edition?: string | string[] }> };

const HOUR_MS = 3_600_000;

const isFresh = (
  briefing: NewsBriefing | null,
  now: Date,
): briefing is NewsBriefing =>
  briefing !== null &&
  now.getTime() - briefing.createdAt.getTime() <
    NEWS_BRIEFING_FRESH_HOURS * HOUR_MS;

/** Runs per request, so it always shows the latest stored stories, in the chosen edition. */
export async function NewsPage({ searchParams }: NewsPageProps) {
  await connection();
  const { edition: fromUrl } = await searchParams;
  // Only the browser knows the language, so without an edition in the address both are prepared.
  const editions = { en: chooseNewsEdition(fromUrl, "en"), he: chooseNewsEdition(fromUrl, "he") };
  const data = await getNewsData(Object.values(editions));

  // The briefing is written from the world's press, so it belongs to that edition.
  const worldBrief =
    NEWS_SHOW_BRIEF && isFresh(data.briefing, data.now) ? (
      <InBrief briefing={data.briefing} />
    ) : null;

  const table = (
    <NewsTable table={data.table} updatedAt={data.tableUpdatedAt} now={data.now} />
  );

  // Each language has its own list: a story not yet in Hebrew is never shown to a Hebrew reader.
  const storiesIn = (language: Language) => {
    const israel = editions[language] === "israel";
    const stories = orderForReader(israel ? data.israel : data.world, data.now, NEWS_READER_LIMIT, language);
    return stories.length > 0 ? (
      <NewsFront
        stories={stories}
        language={language}
        table={data.table}
        squad={data.squad}
        now={data.now}
        first={NEWS_FIRST_STORIES}
        brief={israel ? null : worldBrief}
      />
    ) : (
      <NewsEmpty israel={israel} table={table} />
    );
  };

  const editionIn = (language: Language) => (
    <>
      <EditionSwitch value={editions[language]} />
      <TitleRaceStrip table={data.table} />
      {/* Keyed, so changing edition turns the floodlights on again. */}
      <div key={editions[language]} className="nf-edition" data-edition={editions[language]}>
        {storiesIn(language)}
      </div>
    </>
  );

  return <ByLanguage en={editionIn("en")} he={editionIn("he")} />;
}
