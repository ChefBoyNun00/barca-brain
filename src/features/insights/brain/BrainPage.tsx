// The Insights page, Barça's file: who they are (identity, league map, game plan, how games go,
// pain points, match-winners, Europe), then the next matches broken down. Every number comes from
// football-data.org through our database; the written preview is Claude's, checked against those
// numbers by the previews job.

import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { BARCA_CREST_URL } from "@/config/display";
import { BRAIN_FORM_MATCHES, MATCHUP_ROWS_SHOWN } from "@/config/insights";
import { MOMENTS } from "@/config/moments";
import type { MatchPreview } from "@/domain/brain";
import { T } from "@/i18n/language";
import { getMatchPreviews } from "@/server/db/queries/brain";
import { getAppDatabase } from "@/server/db/app-database";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { Crest } from "../Face";
import { matchPhotos } from "../faces";
import { Competition, FormCrests, Kickoff, Team, type CrestResult } from "../Localized";
import { buildBreakdowns, isFullBreakdown, type BrainData, type Breakdown, type SideView, type ThinBreakdown } from "./build";
import { Europe, GamePlan, GameShape, Identity, Landscape, PainPoints, Winners } from "./Chapters";
import { buildDossier, standingOf, type Dossier } from "./dossier";
import { FixtureTabs } from "./FixtureTabs";
import { CountUp, Countdown } from "./Motion";
import { Heartbeat } from "./Heartbeat";
import { seasonOf } from "./season-pulse";
import { loadBrainData } from "./load";
import { teamMatches } from "./profile";
import { METRICS } from "./ranks";
import { Read } from "./Read";
import { Person } from "../Person";
import { Rail, Reveal, type RailItem } from "./Scroll";
import { KeySentence, MetricName, MetricValue, RankText, WithTeam } from "./Words";

export async function BrainPage() {
  await connection();
  const db = getAppDatabase();
  const scope = getCurrentTeamScope();
  // A failed query throws to the app's error page, which offers a retry.
  const [data, squad] = await Promise.all([loadBrainData(db, scope), getSquad(db, scope)]);
  const breakdowns = data ? buildBreakdowns(data, new Date()) : [];
  const dossier = data ? buildDossier(data) : null;
  const previews = await getMatchPreviews(
    db,
    breakdowns.map((b) => b.match.id),
  );
  // Barça's scorers in squad photos (freely licensed, from Wikimedia).
  const photos = matchPhotos(dossier?.players.map((p) => p.name) ?? [], squad);
  const season = data ? seasonOf(data.results, data.barcaId) : null;
  const hasNext = data !== null && breakdowns.length > 0;
  const rail: RailItem[] = [
    ...(dossier
      ? ([
          { id: "identity", label: "dossier.nav.identity" },
          { id: "map", label: "dossier.nav.map" },
          { id: "game", label: "dossier.nav.game" },
          { id: "matches", label: "dossier.nav.matches" },
          { id: "pain", label: "dossier.nav.pain" },
          { id: "players", label: "dossier.nav.players" },
          ...(dossier.competitions.some((c) => !c.isLeague) ? [{ id: "europe", label: "dossier.nav.europe" } as const] : []),
        ] satisfies RailItem[])
      : []),
    ...(hasNext ? [{ id: "next", label: "dossier.nav.next" } as const] : []),
  ];

  return (
    <div className="br dz">
      <Hero dossier={dossier} season={scope.season} />
      {season && season.beats.length > 0 && <Heartbeat season={season} />}
      {rail.length > 0 && <Rail items={rail} />}

      {dossier ? (
        <>
          <Identity dossier={dossier} />
          <Landscape dossier={dossier} />
          <GamePlan dossier={dossier} />
          <GameShape dossier={dossier} />
          <PainPoints dossier={dossier} />
          <Winners dossier={dossier} photos={photos} />
          <Europe dossier={dossier} />
        </>
      ) : (
        <p className="dz-empty">
          <T k="dossier.empty" />
        </p>
      )}

      {data && breakdowns.length > 0 && (
        <Reveal id="next" className="dz-chapter" labelledBy="next-title">
          <header className="dz-head">
            <h2 id="next-title" className="dz-title">
              <T k="dossier.next.title" />
            </h2>
            <p className="dz-note">
              <T k="brain.hero.lede" vars={{ count: breakdowns.length }} />
            </p>
          </header>
          <FixtureTabs
            tabs={breakdowns.map((b) => (
              <FixtureTab key={b.match.id} breakdown={b} />
            ))}
            panels={breakdowns.map((b) => (
              <FixturePanel key={b.match.id} breakdown={b} data={data} preview={previews.get(b.match.id)} />
            ))}
          />
        </Reveal>
      )}

      <p className="br-source">
        <T k="brain.source" />
      </p>
    </div>
  );
}

/* ---------- The opening: who this Barça are, in four numbers ---------- */

function Hero({ dossier, season }: { dossier: Dossier | null; season: number }) {
  const figures = dossier
    ? [
        { k: "dossier.hero.position" as const, value: dossier.league.position === null ? "–" : String(dossier.league.position) },
        { k: "dossier.hero.goals" as const, value: (dossier.total.goalsFor / dossier.total.played).toFixed(1) },
        { k: "dossier.hero.conceded" as const, value: (dossier.total.goalsAgainst / dossier.total.played).toFixed(1) },
        { k: "dossier.hero.wins" as const, value: `${Math.round((dossier.total.won / dossier.total.played) * 100)}%` },
      ]
    : [];
  return (
    <>
      {/* The Camp Nou at night behind the opening. */}
      <div className="br-stage" aria-hidden="true">
        <Image src={MOMENTS.campNouNight.src} alt="" fill priority sizes="100vw" className="br-stage-photo" />
      </div>
      <header className="br-hero dz-hero">
        <p className="dz-eyebrow">
          <T k="dossier.hero.season" />{" "}
          <bdi dir="ltr">
            {season}-{String((season + 1) % 100).padStart(2, "0")}
          </bdi>
        </p>
        <h1 className="br-title">
          <T k="dossier.hero.title" />
        </h1>
        {dossier && (
          <>
            <p className="br-lede">
              <T
                k="dossier.hero.lede"
                vars={{ played: dossier.total.played, won: dossier.total.won, drawn: dossier.total.drawn, lost: dossier.total.lost }}
              />
            </p>
            <dl className="dz-figures">
              {figures.map((figure) => (
                <div key={figure.k}>
                  <dt>
                    <T k={figure.k} />
                  </dt>
                  <dd dir="ltr">
                    <CountUp text={figure.value} />
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </header>
    </>
  );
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
}: {
  breakdown: Breakdown | ThinBreakdown;
  data: BrainData;
  preview: MatchPreview | undefined;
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

      <Matchup barca={barca} opponent={opponent} name={opponentName} crest={match.opponent?.logoUrl ?? null} />

      <div className="br-lead">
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
          {opponent.scorers.length > 0 && (
            <div className="dz-danger">
              <h4>
                <WithTeam k="dossier.next.danger" opponent={opponentName} />
              </h4>
              <ul>
                {opponent.scorers.map((scorer) => (
                  <li key={scorer.name}>
                    <Person name={scorer.name} />
                    <b>
                      {scorer.goals === 1 ? <T k="brain.scorers.goalsOne" /> : <T k="brain.scorers.goals" vars={{ goals: scorer.goals }} />}
                    </b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <Read preview={preview} />
      </div>
    </div>
  );
}

/** Where the match will be decided: the measures on which the two teams are furthest apart. */
function Matchup({ barca, opponent, name, crest }: { barca: SideView; opponent: SideView; name: string; crest: string | null }) {
  const rows = METRICS.flatMap((metric) => {
    const ours = barca.ranks?.get(metric.key);
    const theirs = opponent.ranks?.get(metric.key);
    return ours && theirs ? [{ metric: metric.key, ours, theirs, apart: Math.abs(standingOf(ours) - standingOf(theirs)) }] : [];
  })
    .sort((a, b) => b.apart - a.apart)
    .slice(0, MATCHUP_ROWS_SHOWN);
  if (rows.length === 0) return null;
  return (
    <section className="dz-duel">
      <h3 className="br-block-title">
        <T k="dossier.next.duel" />
      </h3>
      <p className="dz-note">
        <T k="dossier.next.duelNote" />
      </p>
      <ul>
        {rows.map(({ metric, ours, theirs }) => (
          <li key={metric}>
            <h4>
              <MetricName metric={metric} />
            </h4>
            {[
              { who: "barca", rank: ours, label: <T k="brain.side.barca" />, url: BARCA_CREST_URL },
              { who: "opponent", rank: theirs, label: <Team name={name} />, url: crest },
            ].map((side) => (
              <p key={side.who} className="dz-duel-row" data-who={side.who}>
                <span className="dz-duel-team">
                  <Crest url={side.url} size={20} fit />
                  <span className="sr-only">{side.label}</span>
                </span>
                <span className="dz-duel-bar" aria-hidden="true">
                  <i style={{ "--to": 0.06 + standingOf(side.rank) * 0.94 } as CSSProperties} />
                </span>
                <span className="dz-duel-value">
                  <MetricValue value={side.rank.value} format={side.rank.format} />
                  <small>
                    <RankText rank={side.rank} />
                  </small>
                </span>
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
