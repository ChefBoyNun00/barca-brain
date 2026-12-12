import Link from "next/link";
import { STORY_PAGE_REPORTS_SHOWN } from "@/config/news";
import type { LeagueRow, SquadPlayer } from "@/domain/home";
import { DuoPhoto } from "@/components/DuoPhoto";
import { T } from "@/i18n/language";
import { AskLink } from "../ask/AskLink";
import { Person } from "../insights/Person";
import { CertaintyMeter } from "./CertaintyMeter";
import { Coverage } from "./Coverage";
import { Row } from "./NewsFront";
import { Stand } from "./Stand";
import { StoryFacts } from "./StoryFacts";
import { StoryLink } from "./StoryLink";
import { StagePicture } from "./StoryPicture";
import { CoverageText, StoryBody, StoryHeadline, StoryKeyFacts, StoryStandfirst } from "./StoryText";
import { headlineOf, meterStepOf, standfirstOf, topicOf, type NewsStory } from "./stories";

type StoryViewProps = {
  story: NewsStory;
  related: NewsStory[];
  squad: SquadPlayer[];
  table: LeagueRow[];
  now: Date;
};

/** One story, in full. Without a write-up yet, each outlet's own summary stands in. */
export function StoryView({ story, related, squad, table, now }: StoryViewProps) {
  const { writeup } = story;
  const players = squad.filter((player) => story.players.includes(player.name));
  const [next, ...others] = related;
  return (
    <article className="ns">
      {/* How far through the story you are: a thin gold line under the header. */}
      <div className="ns-progress" aria-hidden="true" />

      <header className="ns-stage" data-surface="dark">
        <div className="nf-lights">
          <StagePicture story={story} squad={squad} />
        </div>
        <Link href="/news" className="ns-back">
          <T k="arrow.back" /> <T k="news.back" />
        </Link>
        <div className="ns-words">
          <h1 className="ns-title" dir="auto">
            <StoryHeadline story={story} />
          </h1>
          {standfirstOf(story) && (
            <p className="ns-summary" dir="auto">
              <StoryStandfirst story={story} />
            </p>
          )}
          <div className="ns-facts">
            <StoryFacts story={story} now={now} />
            {topicOf(story) === "transfers" && <CertaintyMeter step={meterStepOf(story)} />}
          </div>
        </div>
      </header>

      <div className="ns-layout">
        <div className="ns-main">
          {writeup ? (
            <>
              <StoryBody writeup={writeup} squad={squad} />
              <p className="ns-note">
                <T k="news.aiNote" vars={{ count: writeup.articleCount }} />
              </p>
            </>
          ) : (
            <>
              <p className="ns-writing">
                <T k="news.writing" />
              </p>
              <ul className="ns-reports">
                {story.coverage.slice(0, STORY_PAGE_REPORTS_SHOWN).map((article) => (
                  <li key={article.id}>
                    <CoverageText article={article} />
                    <p className="ns-report-outlet">{article.outlet}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <aside className="ns-side">
          {writeup && <StoryKeyFacts writeup={writeup} />}
          {players.length > 0 && (
            <ul className="ns-players">
              {players.map((player) => (
                <li key={player.id}>
                  <Link href={`/squad/${player.id}`}>
                    <DuoPhoto player={player} className="ns-player-photo" sizes="4rem" />
                    <Person name={player.name} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <AskLink question="news.askQuery" vars={{ headline: headlineOf(story) }} className="ns-ask">
            <T k="news.askAbout" /> <T k="arrow.forward" />
          </AskLink>
        </aside>
      </div>

      <Coverage story={story} now={now} />

      {next && (
        <section className="ns-next-up" aria-labelledby="ns-next-up-title">
          <h2 id="ns-next-up-title" className="nf-section-title">
            <T k="news.readNext" />
          </h2>
          <div className="ns-next-story">
            <StoryLink story={next} className="ns-next-link">
              <div className="ns-next-picture">
                <StagePicture story={next} squad={squad} />
              </div>
              <div className="ns-next-words">
                <h3 className="ns-next-title" dir="auto">
                  <StoryHeadline story={next} />
                </h3>
                {next.outletCount > 1 && <Stand story={next} />}
                <StoryFacts story={next} now={now} />
              </div>
            </StoryLink>
          </div>
          {others.length > 0 && (
            <ol className="nf-rows">
              {others.map((other) => (
                <Row key={other.id} story={other} squad={squad} table={table} now={now} />
              ))}
            </ol>
          )}
        </section>
      )}
    </article>
  );
}
