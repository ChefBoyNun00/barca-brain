import Link from "next/link";
import { STORY_PAGE_REPORTS_SHOWN } from "@/config/news";
import type { LeagueRow, SquadPlayer } from "@/domain/home";
import { T } from "@/i18n/language";
import { CertaintyMeter } from "./CertaintyMeter";
import { SourceLinks } from "./Coverage";
import { Row } from "./NewsFront";
import { StoryFacts } from "./StoryFacts";
import { StagePicture } from "./StoryPicture";
import { CoverageText, StoryBody, StoryHeadline, StoryKeyFacts, StoryStandfirst } from "./StoryText";
import { meterStepOf, standfirstOf, topicOf, willBeWritten, type NewsStory } from "./stories";

type StoryViewProps = {
  story: NewsStory;
  related: NewsStory[];
  squad: SquadPlayer[];
  table: LeagueRow[];
  now: Date;
};

/** One story, in full. Without a write-up yet, each outlet's own summary stands in. */
export function StoryView({ story, related, now }: Omit<StoryViewProps, "table">) {
  const { writeup } = story;
  return (
    <article className="ns ar">
      {/* How far through the story you are: a thin gold line under the header. */}
      <div className="ns-progress" aria-hidden="true" />

      <header className="ar-head">
        <Link href="/news" className="ar-back">
          <T k="arrow.back" /> <T k="news.back" />
        </Link>
        <h1 className="ar-title" dir="auto">
          <StoryHeadline story={story} />
        </h1>
        {standfirstOf(story) && (
          <p className="ar-summary" dir="auto">
            <StoryStandfirst story={story} />
          </p>
        )}
        {/* The EU's AI Act wants this said where the reader first meets the text, not only at its end. */}
        {writeup && (
          <p className="ai-label">
            <T k="news.aiLabel" />
          </p>
        )}
        <div className="ar-facts">
          <StoryFacts story={story} now={now} />
          {topicOf(story) === "transfers" && <CertaintyMeter step={meterStepOf(story)} />}
        </div>
      </header>

      <div className="ar-picture">
        <StagePicture story={story} />
      </div>

      <div className="ns-layout">
        <div className="ns-main">
          {writeup ? (
            <>
              <StoryBody writeup={writeup} />
              <p className="ns-note">
                <T k="news.aiNote" vars={{ count: writeup.articleCount }} />
              </p>
              {/* The papers it came from, each a link to its own report: credit without the old "reported by" section. */}
              <SourceLinks story={story} />
            </>
          ) : (
            <>
              {willBeWritten(story, now) && (
                <p className="ns-writing">
                  <T k="news.writing" />
                </p>
              )}
              <ul className="ns-reports">
                {story.coverage.slice(0, STORY_PAGE_REPORTS_SHOWN).map((article) => (
                  <li key={article.id}>
                    <CoverageText article={article} />
                    <p className="ns-report-outlet">
                      <a href={article.url} target="_blank" rel="noreferrer">
                        <bdi>{article.outlet}</bdi>
                      </a>
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <aside className="ns-side">
          {writeup && <StoryKeyFacts writeup={writeup} />}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="fm-card ar-next" aria-labelledby="ns-next-up-title">
          <h2 id="ns-next-up-title" className="fm-card-title">
            <T k="news.readNext" />
          </h2>
          <ol className="fm-rows">
            {related.map((other) => (
              <Row key={other.id} story={other} now={now} />
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
