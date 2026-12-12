import { STORY_PAGE_OUTLETS_SHOWN, type PressSide } from "@/config/news";
import type { NewsArticle } from "@/domain/news";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { FirstReport } from "./FirstReport";
import { Stand } from "./Stand";
import { StoryAge } from "./StoryAge";
import { firstReportOf, newestPerOutlet, STAND_ORDER, type NewsStory } from "./stories";

const SIDE_LABELS = {
  barcelona: "press.barcelona",
  madrid: "press.madrid",
  national: "press.national",
  english: "press.english",
  israel: "press.israel",
  official: "press.official",
} as const satisfies Record<PressSide, TextKey>;

function Outlets({ articles, now }: { articles: NewsArticle[]; now: Date }) {
  return (
    <ul className="ns-outlets">
      {articles.map((article) => (
        <li key={article.id}>
          <a href={article.url} target="_blank" rel="noreferrer">
            <bdi>{article.outlet}</bdi>
          </a>{" "}
          <span>
            <StoryAge date={article.publishedAt} now={now} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Who is running the story: the stand, full size, and under it each block of cards by name, every
 * outlet a link to its own report. The colours are the same in both, so the names are the legend.
 */
export function Coverage({ story, now }: { story: NewsStory; now: Date }) {
  const sources = newestPerOutlet(story.coverage);
  const first = firstReportOf(story);
  return (
    <section className="ns-coverage" aria-labelledby="ns-coverage-title">
      <div className="nf-section-head">
        <h2 id="ns-coverage-title" className="nf-section-title">
          <T k="news.reportedBy" />
        </h2>
        {sources.length > 1 && (
          <p>
            <T k="news.standNote" /> {first && <FirstReport article={first} now={now} />}
          </p>
        )}
      </div>
      {sources.length > 1 && <Stand story={story} size="large" />}
      <div className="ns-blocks">
        {STAND_ORDER.map((side) => {
          const articles = sources.filter((article) => article.pressSide === side);
          if (articles.length === 0) return null;
          return (
            <div key={side} className="ns-block">
              <h3 data-side={side}>
                <T k={SIDE_LABELS[side]} />
              </h3>
              <Outlets articles={articles.slice(0, STORY_PAGE_OUTLETS_SHOWN)} now={now} />
              {articles.length > STORY_PAGE_OUTLETS_SHOWN && (
                <details>
                  <summary>
                    <T k="news.briefingMore" vars={{ count: articles.length - STORY_PAGE_OUTLETS_SHOWN }} />
                  </summary>
                  <Outlets articles={articles.slice(STORY_PAGE_OUTLETS_SHOWN)} now={now} />
                </details>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
