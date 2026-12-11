// The brain: Barça's next matches broken down from every result this season, then Barça's own
// strengths and weak spots. Every number comes from football-data.org through our database; the
// written preview is Claude's, checked against those numbers by the previews job.

import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { BARCA_CREST_URL } from "@/config/display";
import { BRAIN_FORM_MATCHES, STRENGTH_TOP_RANK } from "@/config/insights";
import { MOMENTS } from "@/config/moments";
import type { CompetitionScorer, MatchPreview } from "@/domain/brain";
import { T } from "@/i18n/language";
import { getMatchPreviews } from "@/server/db/queries/brain";
import { getAppDatabase } from "@/server/db/app-database";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { Crest, Face } from "../Face";
import { matchPhotos } from "../faces";
import { Person } from "../Person";
import { Competition, FormCrests, Kickoff, Team, type CrestResult } from "../Localized";
import { buildBarcaView, buildBreakdowns, isFullBreakdown, type BrainData, type Breakdown, type SideView, type ThinBreakdown } from "./build";
import { FixtureTabs } from "./FixtureTabs";
import { CountUp, Countdown } from "./Motion";
import { Heartbeat } from "./Heartbeat";
import { seasonOf } from "./season-pulse";
import { loadBrainData } from "./load";
import { teamMatches } from "./profile";
import { METRICS, type Rank } from "./ranks";
import { Read } from "./Read";
import { Ticker, type TickerItem } from "./Ticker";
import { AfterHalfTime, Block, HalvesMatchup, HalvesSolo, RankBoard, Records, Scorers, WdlKey, type BoardRow } from "./Visuals";
import { KeySentence, MetricName, MetricValue, RankText, WithCompetition, WithTeam } from "./Words";

export async function BrainPage() {
  await connection();
  const db = getAppDatabase();
  const scope = getCurrentTeamScope();
  // A failed query throws to the app's error page, which offers a retry.
  const [data, squad] = await Promise.all([loadBrainData(db, scope), getSquad(db, scope)]);
  const breakdowns = data ? buildBreakdowns(data, new Date()) : [];
  const barca = data ? buildBarcaView(data) : null;
  const previews = await getMatchPreviews(
    db,
    breakdowns.map((b) => b.match.id),
  );
  // Barça's scorers in squad photos (freely licensed, from Wikimedia). Opponents have none.
  const scorerNames = [...new Set(breakdowns.flatMap((b) => (isFullBreakdown(b) ? b.barca.scorers : [])).concat(barca?.scorers ?? []).map((s) => s.name))];
  const photos = matchPhotos(scorerNames, squad);
  const season = data ? seasonOf(data.results, data.barcaId) : null;

  return (
    <div className="br">
      {/* The stage: the Camp Nou at night behind the headline and the match switcher. */}
      <div className="br-stage" aria-hidden="true">
        <Image src={MOMENTS.campNouNight.src} alt="" fill priority sizes="100vw" className="br-stage-photo" />
      </div>
      <Ticker items={tickerItems(breakdowns, barca)} />
      <header className="br-hero">
        <h1 className="br-title">
          <T k="brain.hero.title" />
        </h1>
        <p className="br-lede">
          {breakdowns.length > 0 ? (
            <T k="brain.hero.lede" vars={{ count: breakdowns.length }} />
          ) : (
            <T k="brain.hero.none" />
          )}
        </p>
      </header>

      {season && season.beats.length > 0 && <Heartbeat season={season} />}

      {data && breakdowns.length > 0 && (
        <FixtureTabs
          tabs={breakdowns.map((b) => (
            <FixtureTab key={b.match.id} breakdown={b} />
          ))}
          panels={breakdowns.map((b) => (
            <FixturePanel key={b.match.id} breakdown={b} data={data} preview={previews.get(b.match.id)} photos={photos} />
          ))}
        />
      )}

      {barca && <BarcaSection barca={barca} photos={photos} />}

      <p className="br-source">
        <T k="brain.source" />
      </p>
    </div>
  );
}

/* ---------- The ticker's facts: keys of the next matches, Barça's strengths, the scorers ---------- */

/** How many keys of each match run in the ticker. */
const TICKER_KEYS_PER_MATCH = 2;

function tickerItems(breakdowns: (Breakdown | ThinBreakdown)[], barca: ReturnType<typeof buildBarcaView>): TickerItem[] {
  const keys: TickerItem[] = breakdowns.filter(isFullBreakdown).flatMap((b) =>
    b.keys.slice(0, TICKER_KEYS_PER_MATCH).map((key) => ({
      key: `${b.match.id}-${key.id}`,
      crest: b.match.opponent?.logoUrl ?? null,
      text: <KeySentence matchKey={key} opponent={b.match.opponent?.name ?? ""} />,
    })),
  );
  const strengths: TickerItem[] = (barca?.strengths ?? []).map((rank) => ({
    key: `strength-${rank.key}`,
    crest: BARCA_CREST_URL,
    text: (
      <>
        <MetricName metric={rank.key} />: <RankText rank={rank} />
      </>
    ),
  }));
  const scorers: TickerItem[] = (barca?.scorers ?? []).map((scorer) => ({
    key: `scorer-${scorer.name}`,
    crest: BARCA_CREST_URL,
    text: (
      <>
        <Person name={scorer.name} />:{" "}
        {scorer.goals === 1 ? <T k="brain.scorers.goalsOne" /> : <T k="brain.scorers.goals" vars={{ goals: scorer.goals }} />}
      </>
    ),
  }));
  // Dealt in turn, so Barça facts and opponents' facts alternate along the belt.
  const barcaFacts = [...scorers, ...strengths];
  return Array.from({ length: Math.max(keys.length, barcaFacts.length) }, (_, i) => [barcaFacts[i], keys[i]])
    .flat()
    .filter((item): item is TickerItem => item !== undefined);
}

/* ---------- The switcher's tab: who, where, when ---------- */

function FixtureTab({ breakdown }: { breakdown: Breakdown | ThinBreakdown }) {
  const { match } = breakdown;
  const opponent = match.opponent;
  return (
    <>
      <span className="br-tab-crest">
        <Crest url={opponent?.logoUrl ?? null} size={36} fit />
      </span>
      <span className="br-tab-text">
        <span className="br-tab-name">{opponent && <Team name={opponent.name} />}</span>
        <span className="br-tab-meta">
          <T k={match.isHome ? "brain.tabs.home" : "brain.tabs.away"} />
          {" · "}
          <Kickoff date={match.kickoffAt} />
        </span>
      </span>
    </>
  );
}

/* ---------- One match's breakdown ---------- */

function formOf(data: BrainData, teamId: string, competitionId: string): CrestResult[] {
  return teamMatches(data.results, teamId, competitionId)
    .slice(-BRAIN_FORM_MATCHES)
    .map((m) => ({
      key: m.id,
      outcome: m.outcome,
      opponent: m.opponent.name,
      logoUrl: m.opponent.logoUrl,
      goalsFor: m.goalsFor,
      goalsAgainst: m.goalsAgainst,
    }));
}

function Side({
  name,
  crest,
  side,
  form,
  from,
}: {
  name: ReactNode;
  crest: string | null;
  side: SideView;
  form: CrestResult[];
  /** Which side of the stage the crest walks in from. */
  from: "start" | "end";
}) {
  return (
    <div className="br-side" data-from={from}>
      <span className="br-side-crest">
        <Crest url={crest} size={120} fit />
      </span>
      <p className="br-side-name">{name}</p>
      {side.standing && (
        <p className="br-side-rank">
          <T k="bc.hero.rank" vars={{ rank: side.standing.rank, points: side.standing.points }} />
        </p>
      )}
      <FormCrests results={form} compact />
    </div>
  );
}

function FixturePanel({
  breakdown,
  data,
  preview,
  photos,
}: {
  breakdown: Breakdown | ThinBreakdown;
  data: BrainData;
  preview: MatchPreview | undefined;
  photos: Map<string, string>;
}) {
  const { match } = breakdown;
  const opponentName = match.opponent?.name ?? "";

  if (!isFullBreakdown(breakdown)) {
    return (
      <div className="br-thin">
        <p>
          {breakdown.reason === "no-opponent" ? (
            <WithTeam k="brain.thin.noOpponent" opponent={opponentName} />
          ) : (
            <T k="brain.thin.noCompetition" />
          )}
        </p>
      </div>
    );
  }

  const { barca, opponent, keys, competitionId } = breakdown;
  const opponentId = match.opponent?.id ?? "";
  const rows: BoardRow[] = METRICS.map((metric) => ({
    metric: metric.key,
    barca: barca.ranks?.get(metric.key),
    opponent: opponent.ranks?.get(metric.key),
  }));
  const sides = [
    { label: <T k="brain.side.barca" />, profile: barca.profile },
    { label: <Team name={opponentName} />, profile: opponent.profile },
  ];

  return (
    <div className="br-match">
      <header className="br-matchup">
        <Side
          name={<T k="brain.side.barca" />}
          crest={BARCA_CREST_URL}
          side={barca}
          form={formOf(data, data.barcaId, competitionId)}
          from="start"
        />
        <div className="br-matchup-mid">
          <p className="br-matchup-comp">
            <Competition name={match.competition} />
          </p>
          <Countdown kickoff={match.kickoffAt.toISOString()} />
          <p className="br-matchup-when">
            <Kickoff date={match.kickoffAt} />
          </p>
          <p className="br-matchup-venue">
            <T k={match.isHome ? "brain.tabs.home" : "brain.tabs.away"} />
          </p>
        </div>
        <Side
          name={<Team name={opponentName} />}
          crest={match.opponent?.logoUrl ?? null}
          side={opponent}
          form={formOf(data, opponentId, competitionId)}
          from="end"
        />
      </header>

      <div className="br-lead">
        <Read preview={preview} />
        <section className="br-keys">
          <h3 className="br-block-title">
            <T k="brain.keys.title" />
          </h3>
          {keys.length === 0 ? (
            <p className="br-faint">
              <T k="brain.keys.none" />
            </p>
          ) : (
            <ol className="br-key-list">
              {keys.map((key, index) => (
                <li key={key.id} className="br-key" data-tone={key.tone} style={{ "--i": index } as CSSProperties}>
                  {/* Whose key it is, in the crest behind it: theirs for a threat, Barça's otherwise. */}
                  <span className="br-key-mark" aria-hidden="true">
                    <Crest url={key.tone === "danger" ? (match.opponent?.logoUrl ?? null) : BARCA_CREST_URL} size={96} fit />
                  </span>
                  <span className="br-key-tone">
                    <T k={`brain.keys.${key.tone}`} />
                  </span>
                  <span className="br-key-figure" dir="ltr">
                    <CountUp text={key.figure} />
                  </span>
                  <p className="br-key-text">
                    <KeySentence matchKey={key} opponent={opponentName} />
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="br-grid">
        <Block title={<T k="brain.board.title" />} note={<T k="brain.board.note" />} wide>
          <RankBoard rows={rows} opponent={opponentName} opponentCrest={match.opponent?.logoUrl ?? null} />
        </Block>
        <Block
          title={<T k="brain.halves.title" />}
          note={<T k="brain.halves.perMatch" />}
        >
          <HalvesMatchup barca={barca.profile} opponent={opponent.profile} name={opponentName} />
        </Block>
        <Block title={<T k="brain.ht.title" />} note={<T k="brain.ht.note" />}>
          <AfterHalfTime sides={sides} />
          <WdlKey />
        </Block>
        <Block title={<T k="brain.record.title" />} note={<T k="brain.record.note" />}>
          <Records sides={sides} marked={{ 0: match.isHome ? "home" : "away", 1: match.isHome ? "away" : "home" }} />
        </Block>
        <Block title={<T k="brain.scorers.title" />}>
          <div className="br-scorer-sides">
            <div>
              <p className="br-scorer-team">
                <T k="brain.side.barca" />
              </p>
              <Scorers scorers={barca.scorers} teamGoals={barca.profile.overall.goalsFor} photos={photos} />
            </div>
            <div>
              <p className="br-scorer-team">
                <Team name={opponentName} />
              </p>
              <Scorers scorers={opponent.scorers} teamGoals={opponent.profile.overall.goalsFor} tone="opponent" />
            </div>
          </div>
        </Block>
      </div>
    </div>
  );
}

/* ---------- Barça, read the same way ---------- */

function RankList({ ranks }: { ranks: Rank[] }) {
  return (
    <ul className="br-sw-list">
      {ranks.map((rank) => (
        <li key={rank.key}>
          <span className="br-sw-name">
            <MetricName metric={rank.key} />
          </span>
          <span className="br-sw-rank">
            <RankText rank={rank} />
          </span>
          <span className="br-sw-value">
            <MetricValue value={rank.value} format={rank.format} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Barça's top scorers as big photo cards, the goals counting up. */
function StarCards({ scorers, teamGoals, photos }: { scorers: CompetitionScorer[]; teamGoals: number; photos: Map<string, string> }) {
  return (
    <ol className="br-stars">
      {scorers.map((scorer, index) => (
        <li key={scorer.name} className="br-star" style={{ "--i": index } as CSSProperties}>
          <span className="br-star-photo">
            <Face name={scorer.name} photo={photos.get(scorer.name) ?? null} size={168} />
          </span>
          <span className="br-star-goals" dir="ltr">
            <CountUp text={String(scorer.goals)} />
          </span>
          <span className="br-star-name">
            <Person name={scorer.name} />
          </span>
          <span className="br-star-share">
            {scorer.goals === 1 ? (
              <T k="brain.scorers.goalsOne" />
            ) : (
              <T k="brain.scorers.goals" vars={{ goals: scorer.goals }} />
            )}
            {" · "}
            <T k="brain.scorers.share" vars={{ share: Math.round(teamGoals === 0 ? 0 : (scorer.goals / teamGoals) * 100) }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

function BarcaSection({
  barca,
  photos,
}: {
  barca: NonNullable<ReturnType<typeof buildBarcaView>>;
  photos: Map<string, string>;
}) {
  const rows: BoardRow[] = METRICS.map((metric) => ({ metric: metric.key, barca: barca.ranks?.get(metric.key) }));
  const sides = [{ label: <T k="brain.side.barca" />, profile: barca.profile }];
  return (
    <section className="br-barca" aria-labelledby="br-barca-title">
      <div className="br-band" aria-hidden="true">
        <Image src={MOMENTS.campNouBowl.src} alt="" fill sizes="100vw" className="br-band-photo" />
      </div>
      <header className="br-section-head">
        <span className="br-section-crest" aria-hidden="true">
          <Crest url={BARCA_CREST_URL} size={72} fit />
        </span>
        <h2 id="br-barca-title" className="br-section-title">
          <T k="brain.barca.title" />
        </h2>
        <p className="br-lede">
          <WithCompetition k="brain.barca.lede" competition={barca.competition} vars={{ played: barca.profile.overall.played }} />
        </p>
      </header>

      <section className="br-stars-block" aria-labelledby="br-stars-title">
        <h3 id="br-stars-title" className="br-block-title">
          <T k="brain.scorers.title" />
        </h3>
        <StarCards scorers={barca.scorers} teamGoals={barca.profile.overall.goalsFor} photos={photos} />
      </section>

      <div className="br-sw">
        <div className="br-sw-col" data-tone="edge">
          <h3 className="br-block-title">
            <T k="brain.sw.strengths" />
          </h3>
          {barca.strengths.length > 0 ? (
            <RankList ranks={barca.strengths} />
          ) : (
            <p className="br-faint">
              <T k="brain.sw.noStrength" vars={{ top: STRENGTH_TOP_RANK }} />
            </p>
          )}
        </div>
        <div className="br-sw-col" data-tone="watch">
          <h3 className="br-block-title">
            <T k="brain.sw.weak" />
          </h3>
          {barca.weakSpots.length > 0 ? (
            <RankList ranks={barca.weakSpots} />
          ) : barca.lowest ? (
            <p className="br-faint">
              <T k="brain.sw.noWeak" vars={{ rank: barca.lowest.rank, of: barca.lowest.of }} />
            </p>
          ) : null}
        </div>
      </div>

      <div className="br-grid">
        <Block title={<T k="brain.barca.ranks" />} note={<T k="brain.board.note" />} wide>
          <RankBoard rows={rows} />
        </Block>
        <Block title={<T k="brain.halves.title" />} note={<T k="brain.halves.perMatch" />}>
          <HalvesSolo profile={barca.profile} />
        </Block>
        <Block title={<T k="brain.ht.title" />} note={<T k="brain.ht.note" />}>
          <AfterHalfTime sides={sides} />
          <WdlKey />
        </Block>
        <Block title={<T k="brain.record.title" />} note={<T k="brain.record.noteBarca" />}>
          <Records sides={sides} />
        </Block>
      </div>
    </section>
  );
}
