// The Insights page: the next matches first (chances, head to head, keys), then the title race,
// the season in numbers, and Barça's file (identity, league map, game plan, pain points,
// match-winners, Europe). Every number comes from football-data.org through our database; the
// written preview is Claude's, checked against those numbers by the previews job.

import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { BARCA_CREST_URL } from "@/config/display";
import { BRAIN_FORM_MATCHES, RUN_IN_MATCHES } from "@/config/insights";
import { MOMENTS } from "@/config/moments";
import type { MatchPreview } from "@/domain/brain";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { getMatchPreviews, getRemainingLeagueMatches } from "@/server/db/queries/brain";
import { getAppDatabase } from "@/server/db/app-database";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { Crest } from "../Face";
import { matchPhotos } from "../faces";
import { Competition, FormCrests, Kickoff, Team, type CrestResult } from "../Localized";
import { buildBreakdowns, isFullBreakdown, type BrainData, type Breakdown, type SideView, type ThinBreakdown } from "./build";
import { Europe, GamePlan, GameShape, Identity, Landscape, PainPoints, Winners } from "./Chapters";
import { buildDossier, type Dossier } from "./dossier";
import { FixtureTabs } from "./FixtureTabs";
import { forecastMatch, seasonOutlook, strengthsFrom, type RemainingMatch, type Strengths } from "./forecast";
import { HeadToHead, Odds } from "./MatchNumbers";
import { CountUp, Countdown } from "./Motion";
import { Heartbeat } from "./Heartbeat";
import { seasonOf } from "./season-pulse";
import { loadBrainData } from "./load";
import { teamMatches } from "./profile";
import { Read } from "./Read";
import { seasonNumbers } from "./numbers";
import { SeasonTiles } from "./SeasonTiles";
import { Spotlight } from "./Spotlight";
import { TitleForecast, type RunInMatch } from "./TitleForecast";
import { Person } from "../Person";
import { Rail, type RailItem } from "./Scroll";
import { KeySentence, WithTeam } from "./Words";

export async function BrainPage() {
  await connection();
  const db = getAppDatabase();
  const scope = getCurrentTeamScope();
  // A failed query throws to the app's error page, which offers a retry.
  const [data, squad, remaining] = await Promise.all([
    loadBrainData(db, scope),
    getSquad(db, scope),
    getRemainingLeagueMatches(db, scope.season),
  ]);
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
  const numbers = data ? seasonNumbers(data.results, data.barcaId) : null;
  const leagueId = dossier?.league.competitionId ?? null;
  const outlook = data && leagueId ? seasonOutlook(data.results, remaining, leagueId, data.barcaId) : null;
  const tableRow = data?.standings.find((row) => row.competitionId === leagueId && row.teamId === data.barcaId);
  const runIn = data && leagueId ? runInOf(data, remaining, leagueId, new Date()) : [];
  // The player in most goals: scored or set up.
  const involved =
    [...(dossier?.players ?? [])].sort((a, b) => b.goals + (b.assists ?? 0) - (a.goals + (a.assists ?? 0)))[0] ?? null;
  const rail: RailItem[] = [
    ...(hasNext ? [{ id: "next", label: "dossier.nav.next" } as const] : []),
    ...(outlook ? [{ id: "title", label: "stage.nav.title" } as const] : []),
    ...(numbers ? [{ id: "numbers", label: "stage.nav.numbers" } as const] : []),
    ...(dossier ? [{ id: "file", label: "dossier.nav.identity" } as const] : []),
  ];
  // Barça's file, one chapter at a time, so the page stays short.
  const chapters: { label: TextKey; panel: ReactNode }[] = dossier
    ? [
        { label: "dossier.nav.identity", panel: <Identity key="identity" dossier={dossier} /> },
        { label: "dossier.nav.map", panel: <Landscape key="map" dossier={dossier} /> },
        { label: "dossier.nav.game", panel: <GamePlan key="game" dossier={dossier} /> },
        { label: "dossier.nav.matches", panel: <GameShape key="matches" dossier={dossier} /> },
        { label: "dossier.nav.pain", panel: <PainPoints key="pain" dossier={dossier} /> },
        { label: "dossier.nav.players", panel: <Winners key="players" dossier={dossier} photos={photos} /> },
        ...(dossier.competitions.some((c) => !c.isLeague)
          ? [{ label: "dossier.nav.europe" as const, panel: <Europe key="europe" dossier={dossier} /> }]
          : []),
      ]
    : [];

  return (
    <div className="br dz sx">
      {/* The Camp Nou at night behind the opening. */}
      <div className="br-stage" aria-hidden="true">
        <Image src={MOMENTS.campNouNight.src} alt="" fill priority sizes="100vw" className="br-stage-photo" />
      </div>
      <Spotlight root=".sx" selector=".sx-tile, .br-key, .br-tab" />

      {data && breakdowns.length > 0 ? (
        <section id="next" className="sx-next" aria-labelledby="next-title">
          <header className="sx-opening">
            <p className="sx-eyebrow">
              <SeasonLabel season={scope.season} />
            </p>
            <h1 id="next-title" className="sx-headline">
              <T k="dossier.next.title" />
            </h1>
            <p className="sx-lede">
              <T k="brain.hero.lede" vars={{ count: breakdowns.length }} />
            </p>
          </header>
          <FixtureTabs
            tabs={breakdowns.map((b) => (
              <FixtureTab key={b.match.id} breakdown={b} />
            ))}
            panels={breakdowns.map((b) => (
              <FixturePanel key={b.match.id} breakdown={b} data={data} strengths={strengthsOfMatch(data, b)} preview={previews.get(b.match.id)} />
            ))}
          />
        </section>
      ) : (
        <header className="sx-opening">
          <h1 className="sx-headline">
            <T k="dossier.next.title" />
          </h1>
          <p className="sx-lede">
            <T k="brain.hero.none" />
          </p>
        </header>
      )}

      {rail.length > 0 && <Rail items={rail} />}

      {outlook && (
        <TitleForecast
          outlook={outlook}
          now={tableRow && tableRow.played !== null ? { points: tableRow.points, played: tableRow.played } : outlook.team}
          runIn={runIn}
        />
      )}
      {numbers && <SeasonTiles numbers={numbers} involved={involved} photo={involved ? (photos.get(involved.name) ?? null) : null} />}
      {season && season.beats.length > 0 && <Heartbeat season={season} />}

      {dossier ? (
        <div id="file" className="sx-file">
          <Hero dossier={dossier} season={scope.season} />
          <FixtureTabs
            label="dossier.nav.label"
            tabClassName="sx-chip"
            listClassName="sx-chips"
            tabs={chapters.map((chapter) => (
              <T key={chapter.label} k={chapter.label} />
            ))}
            panels={chapters.map((chapter) => chapter.panel)}
          />
        </div>
      ) : (
        <p className="dz-empty">
          <T k="dossier.empty" />
        </p>
      )}

      <p className="br-source">
        <T k="brain.source" />
      </p>
    </div>
  );
}

/** "Season 2026-27", the years kept left to right. */
function SeasonLabel({ season }: { season: number }) {
  return (
    <>
      <T k="dossier.hero.season" />{" "}
      <bdi dir="ltr">
        {season}-{String((season + 1) % 100).padStart(2, "0")}
      </bdi>
    </>
  );
}

/** The scoring strengths of the match's own competition. */
function strengthsOfMatch(data: BrainData, breakdown: Breakdown | ThinBreakdown): Strengths | null {
  return isFullBreakdown(breakdown) ? strengthsFrom(data.results, breakdown.competitionId) : null;
}

/** Barça's next league matches with each opponent's place in the table. */
function runInOf(data: BrainData, remaining: RemainingMatch[], leagueId: string, now: Date): RunInMatch[] {
  const teams = new Map(data.results.filter((r) => r.competitionId === leagueId).flatMap((r) => [r.home, r.away]).map((t) => [t.id, t]));
  return remaining
    // A match already kicked off may still be waiting for its result: it is not "coming up".
    .filter((m) => m.competitionId === leagueId && m.kickoffAt > now && (m.homeId === data.barcaId || m.awayId === data.barcaId))
    .flatMap((m) => {
      const isHome = m.homeId === data.barcaId;
      const opponent = teams.get(isHome ? m.awayId : m.homeId);
      if (!opponent) return [];
      const rank = data.standings.find((row) => row.competitionId === leagueId && row.teamId === opponent.id)?.rank ?? null;
      return [{ id: `${m.homeId}-${m.awayId}`, kickoffAt: m.kickoffAt, isHome, opponent, rank }];
    })
    .slice(0, RUN_IN_MATCHES);
}

/* ---------- Who this Barça are, in four numbers ---------- */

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
      <header className="br-hero dz-hero">
        <p className="dz-eyebrow">
          <SeasonLabel season={season} />
        </p>
        <h2 className="br-title">
          <T k="dossier.hero.title" />
        </h2>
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
  strengths,
  preview,
}: {
  breakdown: Breakdown | ThinBreakdown;
  data: BrainData;
  strengths: Strengths | null;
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
  const forecast = strengths ? forecastMatch(strengths, data.barcaId, opponentId, match.isHome) : null;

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

      {forecast && <Odds forecast={forecast} opponent={opponentName} crest={match.opponent?.logoUrl ?? null} />}
      <HeadToHead barca={barca} opponent={opponent} barcaAtHome={match.isHome} crest={match.opponent?.logoUrl ?? null} />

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
