import { cookies } from "next/headers";
import { connection } from "next/server";
import {
  NEWS_BRIEFING_FRESH_HOURS,
  NEWS_EDITION_COOKIE,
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
  const [{ edition: fromUrl }, jar] = await Promise.all([
    searchParams,
    cookies(),
  ]);
  const edition = chooseNewsEdition(
    fromUrl,
    jar.get(NEWS_EDITION_COOKIE)?.value,
  );
  const data = await getNewsData(edition);
  const israel = edition === "israel";

  // The briefing is written from the world's press, so it belongs to that edition.
  const brief =
    NEWS_SHOW_BRIEF && !israel && isFresh(data.briefing, data.now) ? (
      <InBrief briefing={data.briefing} />
    ) : null;

  const table = (
    <NewsTable table={data.table} updatedAt={data.tableUpdatedAt} now={data.now} />
  );

  // Each language has its own list: a story not yet in Hebrew is never shown to a Hebrew reader.
  const storiesIn = (language: Language) => {
    const world = language === "he" ? data.worldInHebrew : data.world;
    const stories = orderForReader(israel ? data.israel : world, data.now, NEWS_READER_LIMIT, language);
    return stories.length > 0 ? (
      <NewsFront
        stories={stories}
        language={language}
        table={data.table}
        squad={data.squad}
        now={data.now}
        first={NEWS_FIRST_STORIES}
        brief={brief}
      />
    ) : (
      <NewsEmpty israel={israel} table={table} />
    );
  };

  return (
    <>
      <EditionSwitch value={edition} />
      <TitleRaceStrip table={data.table} />
      {/* Keyed, so changing edition turns the floodlights on again. */}
      <div key={edition} className="nf-edition" data-edition={edition}>
        <ByLanguage en={storiesIn("en")} he={storiesIn("he")} />
      </div>
    </>
  );
}
