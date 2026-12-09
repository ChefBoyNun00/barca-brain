// The Insights page, built like a match-night broadcast: the next match and what it is worth,
// then four segments: how to beat the next opponent, who is in form, the coach's fingerprints,
// and how Barça concede. Every number comes from broadcast.ts / tactics.ts / insights.ts.

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { connection } from "next/server";
import { BARCA_CREST_URL } from "@/config/display";
import {
  FINISHING_MIN_GAP,
  FINISHING_MIN_SHOTS,
  FORM_COLD_MAX_RATING,
  FORM_HOT_MIN_RATING,
  FORM_RATING_MIN_MINUTES,
  FORM_RATING_SWING,
  FORM_WINDOW,
  FORM_MIN_MATCHES,
  DRIVERS_MIN_MINUTES,
  DRIVERS_SHOWN,
  LAST_MATCH_STARS,
  BALL_WINNERS_MIN_MINUTES,
  BALL_WINNERS_SHOWN,
  SEASON_RACE_PLAYERS,
  XG_TREND_WINDOW,
} from "@/config/match-stats";
import { STADIUM_PHOTO } from "@/config/photos";
import type { LeagueRow } from "@/domain/home";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import {
  buildBattles,
  buildConceding,
  buildFinishing,
  buildFormSwings,
  buildStakes,
  buildTrends,
  type Battle,
  type Conceding,
  type Finisher,
  type FormSwing,
  type Stakes,
} from "./broadcast";
import { Crest, Face } from "./Face";
import { crestFinder, matchPhotos } from "./faces";
import { buildAttack, buildDeserved, buildDrivers, buildGameStates, buildPressing, buildRace, buildSeasonRace, buildSplits, buildXgTrend, type MatchPlace } from "./analysis";
import { SeasonRace } from "./SeasonRace";
import { BallWinners, BallWinnersKey, PpdaChart, PressBigs, PressCallout, SplitCallout, SplitTable } from "./SeasonSections";
import { TipLayer } from "./TipLayer";
import {
  AttackBigs,
  AttackMap,
  DeservedBigs,
  DeservedCallout,
  DeservedChart,
  DeservedKey,
  Drivers,
  DriversKey,
  GameStateCallout,
  GameStateTable,
  GoalList,
  LanesStrip,
  LuckLines,
  MatchHead,
  OddsBar,
  OddsVerdictLine,
  RaceChart,
  RaceLegend,
  ScoredSpells,
  ScoredTypes,
  Stars,
  TrendCallout,
  TrendChart,
  TrendKey,
} from "./AnalysisSections";
import { getInsightsData } from "./get-insights-data";
import { Big, Card, fixed, Segment, ShotDots, ShotKey, Tape, type TapeRow } from "./parts";
import { buildGameState, buildMomentum, getPlayed, isLatestPlayed, summariseHeadToHead, type GameState } from "./insights";
import { Competition, FormCrests, Kickoff, MatchDay, MatchList, MeetingList, Team, TextWithTeam, type CrestResult } from "./Localized";
import { Person, TextWithPeople } from "./Person";
import { BlockMap, FormationPicture, Pitch, pitchPercent, PressingPicture, shortNames, spreadPlayers, TiltPicture } from "./pitch";
import {
  buildCoach,
  buildPlayers,
  buildShape,
  buildStyle,
  type PlayerProfile,
  type ReportedMatch,
  type Shape,
  type SituationKey,
  type TeamStyle,
} from "./tactics";

const outcomeOf = (goalsFor: number, goalsAgainst: number) => (goalsFor > goalsAgainst ? "W" : goalsFor < goalsAgainst ? "L" : "D");
const meanOf = (values: number[]) => (values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length);

/* ---------- Building blocks ---------- */

/* ---------- The hero: match night ---------- */

function GapText({ gap }: { gap: number }) {
  if (gap === 0) return <T k="bc.stakes.level" />;
  if (gap === 1) return <T k="bc.stakes.aheadOne" />;
  if (gap === -1) return <T k="bc.stakes.behindOne" />;
  return <T k={gap > 0 ? "bc.stakes.ahead" : "bc.stakes.behind"} vars={{ gap: Math.abs(gap) }} />;
}

function StakesStrip({ stakes, opponent }: { stakes: Stakes; opponent: string }) {
  const outcomes: { key: TextKey; gap: number; tone: string }[] = [
    { key: "bc.stakes.win", gap: stakes.ifWin, tone: "W" },
    { key: "bc.stakes.draw", gap: stakes.ifDraw, tone: "D" },
    { key: "bc.stakes.loss", gap: stakes.ifLoss, tone: "L" },
  ];
  return (
    <div className="bc-stakes">
      <p className="bc-stakes-title">
        <TextWithTeam k="bc.stakes.title" opponent={opponent} />
      </p>
      <ol className="bc-stakes-list">
        {outcomes.map((outcome) => (
          <li key={outcome.key} data-outcome={outcome.tone}>
            <span className="bc-stakes-result">
              <T k={outcome.key} />
            </span>
            <span className="bc-stakes-gap">
              <GapText gap={outcome.gap} />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function RankPlate({ row }: { row: LeagueRow | undefined }) {
  if (!row) return null;
  return (
    <span className="bc-rank">
      <T k="bc.hero.rank" vars={{ rank: row.rank, points: row.points }} />
    </span>
  );
}

/* ---------- Segment 1: the next opponent ---------- */

function StatLine({ items }: { items: { label: TextKey; value: string }[] }) {
  return (
    <dl className="bc-statline">
      {items.map((item) => (
        <div key={item.label}>
          <dt>
            <T k={item.label} />
          </dt>
          <dd dir="ltr">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Fighter({ player, photo, side }: { player: PlayerProfile; photo: string | null; side: "us" | "them" }) {
  const stats: { label: TextKey; value: string }[] =
    side === "us"
      ? [
          { label: "bc.stat.dribbles", value: player.per90.dribbles.toFixed(1) },
          { label: "bc.stat.threat", value: (player.per90.xg + player.per90.xa).toFixed(2) },
          // Per 90 like the rest of the card, so it sits next to xG + xA as "what he did" against
          // "what his chances were worth". A season total here read as if it were per 90 too.
          {
            label: "bc.stat.ga",
            value: player.minutes > 0 ? (((player.goals + player.assists) / player.minutes) * 90).toFixed(2) : "–",
          },
        ]
      : [
          { label: "bc.stat.ballWins", value: player.per90.ballWins.toFixed(1) },
          { label: "bc.stat.duels", value: player.duelSuccess === null ? "–" : `${player.duelSuccess}%` },
          { label: "bc.stat.aerials", value: player.per90.aerialsWon.toFixed(1) },
        ];
  return (
    <div className="bc-fighter" data-side={side}>
      <Face name={player.name} photo={photo} size={84} tone={side === "them" ? "opponent" : undefined} />
      <p className="bc-fighter-name">
        <Person name={player.name} short />
      </p>
      {player.position && (
        <p className="bc-fighter-role">
          <T k={`tac.pos.${player.position}`} />
        </p>
      )}
      <StatLine items={stats} />
    </div>
  );
}

function BattleCard({ battle, photos }: { battle: Battle; photos: Map<string, string> }) {
  return (
    <article className="bc-battle">
      <p className="bc-battle-flank">
        <T k={`bc.flank.${battle.flank}`} />
      </p>
      <div className="bc-battle-grid">
        <Fighter player={battle.ours} photo={photos.get(battle.ours.name) ?? null} side="us" />
        <span className="bc-battle-vs" aria-hidden="true">
          <T k="bc.hero.v" />
        </span>
        <Fighter player={battle.theirs} photo={null} side="them" />
      </div>
    </article>
  );
}

function footLine(player: PlayerProfile): { key: TextKey; share: number } | null {
  const shooting = player.shooting;
  if (!shooting) return null;
  const options: { key: TextKey; share: number }[] = [
    { key: "bc.danger.right", share: shooting.right },
    { key: "bc.danger.left", share: shooting.left },
    { key: "bc.danger.head", share: shooting.head },
  ];
  return options.sort((a, b) => b.share - a.share)[0] ?? null;
}

function Dangerman({ player, matches }: { player: PlayerProfile; matches: number }) {
  const foot = footLine(player);
  return (
    <Card title={<T k="bc.danger.title" />} note={<T k="bc.danger.note" vars={{ count: matches }} />} tone="garnet">
      <div className="bc-danger">
        <Face name={player.name} photo={null} size={96} tone="opponent" />
        <div>
          <p className="bc-danger-name">
            <Person name={player.name} />
          </p>
          <p className="bc-danger-role">
            {player.position && <T k={`tac.pos.${player.position}`} />}
            {player.traits.length > 0 && (
              <>
                {" · "}
                {player.traits.map((trait, index) => (
                  <span key={trait}>
                    {index > 0 && ", "}
                    <T k={`tac.trait.${trait}`} />
                  </span>
                ))}
              </>
            )}
          </p>
        </div>
      </div>
      <div className="bc-bigs bc-bigs-5">
        <Big value={String(player.goals)} label={<T k="bc.stat.goals" />} accent />
        <Big value={String(player.assists)} label={<T k="bc.stat.assists" />} accent />
        <Big value={player.per90.xg.toFixed(2)} label={<T k="bc.stat.xg90" />} />
        <Big value={player.per90.xa.toFixed(2)} label={<T k="bc.stat.xa90" />} />
        <Big value={player.per90.shots.toFixed(1)} label={<T k="bc.stat.shots90" />} />
      </div>
      <ul className="bc-facts">
        {foot && (
          <li>
            <T k={foot.key} vars={{ share: foot.share }} />
          </li>
        )}
        {player.favouriteTarget && (
          <li>
            <TextWithPeople k="bc.danger.target" people={{ name: player.favouriteTarget.name }} />
          </li>
        )}
      </ul>
    </Card>
  );
}

const SITUATIONS: SituationKey[] = ["open-play", "fast-break", "set-piece", "penalty"];

function GoalTypes({ conceding }: { conceding: Conceding }) {
  const rows: { key: TextKey; count: number }[] = [
    ...SITUATIONS.map((situation) => ({ key: `tac.situation.${situation}` as TextKey, count: conceding.goalsBy[situation] })),
    { key: "bc.goals.other" as TextKey, count: conceding.otherGoals },
  ].filter((row) => row.count > 0);
  if (rows.length === 0) {
    return (
      <p className="bc-card-note">
        <T k="bc.goals.none" />
      </p>
    );
  }
  const most = Math.max(...rows.map((row) => row.count));
  return (
    <ul className="bc-bars">
      {rows.map((row) => (
        <li key={row.key}>
          <span className="bc-bars-label">
            <T k={row.key} />
          </span>
          <span className="bc-bars-track" aria-hidden="true">
            <span style={{ width: `${(row.count / most) * 100}%` }} />
          </span>
          <span className="bc-bars-value">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

function Spells({ conceding }: { conceding: Conceding }) {
  const spells = conceding.spells;
  if (!spells) return null;
  const most = Math.max(...spells.map((spell) => spell.conceded), 1);
  const total = spells.reduce((sum, spell) => sum + spell.conceded, 0);
  return (
    <>
      <ol className="bc-spells" dir="ltr">
        {spells.map((spell) => (
          <li key={spell.from} data-worst={conceding.worstSpell?.from === spell.from ? "" : undefined}>
            <span className="bc-spell-count">{spell.conceded}</span>
            <span className="bc-spell-bar" style={{ "--h": `${(spell.conceded / most) * 100}%` } as CSSProperties} aria-hidden="true" />
            <span className="bc-spell-time">
              {spell.from}–{spell.to}′
            </span>
          </li>
        ))}
      </ol>
      {conceding.worstSpell && (
        <p className="bc-callout">
          <T
            k="bc.spell.worst"
            vars={{ conceded: conceding.worstSpell.conceded, total, from: conceding.worstSpell.from, to: conceding.worstSpell.to }}
          />
        </p>
      )}
    </>
  );
}

function ConcedingBigs({ conceding }: { conceding: Conceding }) {
  return (
    <div className="bc-bigs">
      <Big value={String(conceding.conceded)} label={<T k="bc.leak.conceded" />} accent />
      <Big value={String(conceding.cleanSheets)} label={<T k="bc.leak.cleanSheets" />} />
      <Big value={fixed(conceding.xgAgainst, 2)} label={<T k="bc.leak.xg" />} />
      <Big value={fixed(conceding.bigChancesAgainst, 1)} label={<T k="bc.leak.bigChances" />} />
    </div>
  );
}

/* ---------- Segment 2: form ---------- */

function SwingCard({ swing, photo, direction }: { swing: FormSwing; photo: string | null; direction: "up" | "down" }) {
  return (
    <li className="bc-swing" data-direction={direction}>
      <Face name={swing.name} photo={photo} size={64} />
      <div className="bc-swing-body">
        <p className="bc-swing-name">
          <Person name={swing.name} />
        </p>
        <p className="bc-swing-line">
          <T k="bc.hot.change" vars={{ before: swing.before.toFixed(2), recent: swing.recent.toFixed(2) }} />
        </p>
        <p className="bc-swing-line">
          <T k="bc.hot.ga" vars={{ window: FORM_WINDOW, goals: swing.recentGoals, assists: swing.recentAssists }} />
        </p>
      </div>
      <span className="bc-swing-change" dir="ltr">
        {swing.change > 0 ? "+" : "−"}
        {Math.abs(swing.change).toFixed(2)}
      </span>
    </li>
  );
}

function FinisherList({ finishers, photos }: { finishers: Finisher[]; photos: Map<string, string> }) {
  return (
    <ul className="bc-finishers">
      {finishers.map((finisher) => (
        <li key={finisher.name}>
          <Face name={finisher.name} photo={photos.get(finisher.name) ?? null} size={44} />
          <span className="bc-finisher-name">
            <Person name={finisher.name} />
            <span className="bc-finisher-line">
              <T k="bc.finish.line" vars={{ goals: finisher.goals, xg: finisher.xg.toFixed(1) }} />
            </span>
          </span>
          <span className="bc-finisher-gap" data-sign={finisher.gap > 0 ? "plus" : "minus"} dir="ltr">
            {finisher.gap > 0 ? "+" : "−"}
            {Math.abs(finisher.gap).toFixed(1)}
          </span>
        </li>
      ))}
    </ul>
  );
}

const tone = (difference: number) => (Math.abs(difference) < 2 ? "even" : difference > 0 ? "over" : "under");

/* ---------- Segment 3: fingerprints ---------- */

function Plate({
  title,
  value,
  label,
  picture,
  body,
  versus,
}: {
  title: TextKey;
  value: string;
  label: ReactNode;
  picture?: ReactNode;
  body: ReactNode;
  versus?: ReactNode;
}) {
  return (
    <article className="bc-plate">
      <h3 className="bc-plate-title">
        <T k={title} />
      </h3>
      <div className="bc-plate-figure">
        <Big value={value} label={label} accent />
        {picture && <div className="bc-plate-picture">{picture}</div>}
      </div>
      <p className="bc-plate-body">{body}</p>
      {versus && <p className="bc-plate-versus">{versus}</p>}
    </article>
  );
}

function Versus({ opponent, value }: { opponent: string | null; value: string | null }) {
  if (!opponent || value === null) return null;
  return <TextWithTeam k="bc.dna.vs" opponent={opponent} vars={{ value }} />;
}

function ShapeBoard({ shape, photos }: { shape: Shape; photos: Map<string, string> }) {
  // Faces are 40px on a ~400px pitch: about 9 m wide and, with the name, 12 m tall.
  const spread = spreadPlayers(shape.players, { across: 9, along: 12 });
  const spot = new Map(spread.map((player) => [player.name, player.average]));
  const names = shortNames(shape.players.map((player) => player.name));
  const shifted = shape.players.filter((player) => player.shift !== null);
  return (
    <div className="bc-shape">
      <figure className="bc-shape-pitch" aria-labelledby="bc-shape-caption">
        <figcaption id="bc-shape-caption" className="sr-only">
          <T k="bc.shape.title" />
        </figcaption>
        <Pitch className="bc-pitch" labelledBy="bc-shape-caption">
          {shape.links.map((link) => {
            // Drawn between the faces as laid out, so each line meets its two players.
            const a = spot.get(link.a);
            const b = spot.get(link.b);
            if (!a || !b) return null;
            const most = shape.links[0]?.perMatch ?? 1;
            return (
              <line
                key={`${link.a}|${link.b}`}
                x1={a.across * 68}
                y1={(1 - a.along) * 105}
                x2={b.across * 68}
                y2={(1 - b.along) * 105}
                className="bc-link"
                strokeWidth={0.4 + (link.perMatch / most) * 1.8}
              />
            );
          })}
        </Pitch>
        <ol className="bc-shape-faces">
          {spread.map((player) => {
            const at = pitchPercent(player.average);
            return (
              <li key={player.name} style={{ left: `${at.left}%`, top: `${at.top}%` }} data-shift={player.shift ? "" : undefined}>
                <Face name={player.name} photo={photos.get(player.name) ?? null} size={40} />
                <span className="bc-shape-name">
                  <Person name={player.name} short englishShort={names.get(player.name)} />
                </span>
              </li>
            );
          })}
        </ol>
      </figure>
      <div className="bc-shape-side">
        {shape.formations[0] && (
          <div className="bc-formation">
            <div className="bc-formation-picture" aria-hidden="true">
              <FormationPicture formation={shape.formations[0].formation} />
            </div>
            <p className="bc-formation-text">
              <span className="bc-formation-name" dir="ltr">
                {shape.formations[0].formation}
              </span>
              <T
                k="bc.shape.formation"
                vars={{
                  count: shape.formations[0].count,
                  total: shape.formations.reduce((sum, f) => sum + f.count, 0),
                }}
              />
            </p>
          </div>
        )}
        {shifted.length > 0 && (
          <>
            <h4 className="bc-subhead">
              <T k="bc.shape.roles" />
            </h4>
            <ul className="bc-roles">
              {shifted.map((player) => (
                <li key={player.name}>
                  <Face name={player.name} photo={photos.get(player.name) ?? null} size={36} />
                  <span>
                    <strong>
                      <Person name={player.name} />
                    </strong>{" "}
                    {player.shift && <T k={`tac.shift.${player.shift}`} />}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Segment 4: defending ---------- */

function LeadLine({ state }: { state: GameState }) {
  if (state.known === 0) return null;
  return (
    <p className="bc-callout">
      {state.leading.played > 0 &&
        (state.pointsDroppedFromAhead === 0 ? (
          <T k="insights.state.noneDropped" />
        ) : (
          <T k="insights.state.dropped" vars={{ points: state.pointsDroppedFromAhead }} />
        ))}{" "}
      {state.trailing.played > 0 && <T k="insights.state.fromBehind" vars={{ points: state.pointsFromBehind }} />}
    </p>
  );
}

/* ---------- The page ---------- */

export async function BroadcastPage() {
  await connection();
  const now = new Date();
  const { matches, table, reports, squad, crests, barca, next, headToHead, opponentMatches } = await getInsightsData(now);

  const momentum = buildMomentum(matches, reports);
  const style = buildStyle(barca);
  const shape = buildShape(barca);
  const players = buildPlayers(barca);
  const coach = buildCoach(barca);
  const state = buildGameState(matches);
  const conceding = buildConceding(barca);
  const swings = buildFormSwings(barca);
  const finishing = buildFinishing(barca);
  const trends = buildTrends(momentum.recent, momentum.before);
  const stakes = buildStakes(next, table);
  const h2h = summariseHeadToHead(headToHead);

  // The deeper analysis: every match with numbers, all competitions.
  const deserved = buildDeserved(barca);
  const xgTrend = buildXgTrend(barca);
  const gameStates = buildGameStates(barca);
  const attack = buildAttack(barca);
  const drivers = buildDrivers(barca, DRIVERS_MIN_MINUTES, DRIVERS_SHOWN);
  const seasonRace = buildSeasonRace(barca, SEASON_RACE_PLAYERS);
  const goalkeepers = new Set(players.filter((p) => p.position === "GK").map((p) => p.name));
  const pressing = buildPressing(barca, BALL_WINNERS_MIN_MINUTES, BALL_WINNERS_SHOWN, goalkeepers);
  const places = new Map<string, MatchPlace>(matches.map((m) => [m.id, { isHome: m.isHome, isLeague: m.isLeague, competition: m.competition }]));
  const splits = buildSplits(barca, places, deserved);
  const last = barca.at(-1) ?? null;
  // The "last match" part only shows when Barça's actual latest match has numbers.
  const showLast = last !== null && isLatestPlayed(matches, last.id);
  const lastFixture = last ? matches.find((m) => m.id === last.id) : undefined;
  const race = last?.report.shots && last.report.goals ? buildRace(last.report.shots, last.report.goals) : null;
  const lastOdds = last ? (deserved.matches.find((m) => m.id === last.id)?.odds ?? null) : null;
  const stars = last
    ? [...(last.report.players ?? [])]
        .filter((p) => p.rating !== null)
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
        .slice(0, LAST_MATCH_STARS)
    : [];
  // Played matches whose numbers have not come in: the page says so rather than calling its totals "the season".
  const missing = getPlayed(matches)
    .filter((m) => !reports.has(m.id))
    .map((m) => ({ name: m.opponent?.name ?? "", date: m.kickoffAt }));

  const opponentName = next?.opponent?.name ?? "";
  const crestOf = crestFinder(crests);
  const opponentCrest = next?.opponent?.logoUrl ?? (opponentName ? crestOf(opponentName) : null);
  const scouted = opponentMatches.length > 0 && next?.opponent ? opponentMatches : [];
  const theirStyle = scouted.length > 0 ? buildStyle(scouted) : null;
  const theirPlayers = scouted.length > 0 ? buildPlayers(scouted) : [];
  const theirConceding = scouted.length > 0 ? buildConceding(scouted) : null;
  const battles = buildBattles(players, theirPlayers);
  const dangerman =
    [...theirPlayers]
      .filter((player) => player.position !== "GK")
      .sort((a, b) => b.per90.xg + b.per90.xa - (a.per90.xg + a.per90.xa))[0] ?? null;

  const photos = matchPhotos(
    [
      ...players.map((p) => p.name),
      ...shape.players.map((p) => p.name),
      ...coach.mostStarted.map((p) => p.name),
      ...swings.rising.map((s) => s.name),
      ...swings.falling.map((s) => s.name),
      ...finishing.above.map((f) => f.name),
      ...finishing.below.map((f) => f.name),
      ...stars.map((p) => p.name),
      ...drivers.map((d) => d.name),
      ...seasonRace.players.map((p) => p.name),
      ...pressing.winners.map((w) => w.name),
    ],
    squad,
  );

  // The table is La Liga's, so places and points only belong next to a league match.
  const usRow = next?.isLeague ? table.find((row) => row.isBarca) : undefined;
  const themRow = next?.isLeague && next.opponent ? table.find((row) => row.teamId === next.opponent?.id) : undefined;
  const ourForm: CrestResult[] = momentum.strip.slice(-FORM_WINDOW).map((match) => ({
    key: match.id,
    outcome: match.outcome,
    opponent: match.opponent?.name ?? "",
    logoUrl: match.opponent?.logoUrl ?? null,
    goalsFor: match.goalsFor,
    goalsAgainst: match.goalsAgainst,
  }));
  const theirForm: CrestResult[] = scouted.slice(-FORM_WINDOW).map((match) => ({
    key: match.id,
    outcome: outcomeOf(match.goalsFor, match.goalsAgainst),
    opponent: match.opponent,
    logoUrl: crestOf(match.opponent),
    goalsFor: match.goalsFor,
    goalsAgainst: match.goalsAgainst,
  }));

  const goalsPerMatch = (list: ReportedMatch[], pick: (m: ReportedMatch) => number) => meanOf(list.map(pick));
  const tapeRows = (them: TeamStyle): TapeRow[] => [
    { key: "bc.tape.goalsFor", us: goalsPerMatch(barca, (m) => m.goalsFor), them: goalsPerMatch(scouted, (m) => m.goalsFor), places: 1 },
    {
      key: "bc.tape.goalsAgainst",
      us: goalsPerMatch(barca, (m) => m.goalsAgainst),
      them: goalsPerMatch(scouted, (m) => m.goalsAgainst),
      places: 1,
      lowerIsBetter: true,
    },
    { key: "bc.tape.xgFor", us: style.xgFor, them: them.xgFor, places: 2 },
    { key: "bc.tape.xgAgainst", us: style.xgAgainst, them: them.xgAgainst, places: 2, lowerIsBetter: true },
    { key: "bc.tape.bigChances", us: style.bigChances, them: them.bigChances, places: 1 },
    { key: "bc.tape.possession", us: style.possession, them: them.possession, places: 0, suffix: "%" },
  ];

  const hasData = barca.length > 0;
  // Without reports on the next opponent the first part is left out; the parts shown count from 01.
  const hasMatchSegment = hasData && scouted.length > 0 && Boolean(theirStyle && theirConceding);
  const segments = [
    hasMatchSegment && "match",
    hasData && showLast && "last",
    hasData && deserved.matches.length > 0 && "deserved",
    hasData && "form",
    hasData && "dna",
    hasData && seasonRace.players.length > 0 && "season",
    hasData && "attack",
    hasData && "defence",
    hasData && pressing.matches.length > 0 && "press",
    hasData && splits.length > 0 && "splits",
  ].filter((id): id is string => Boolean(id));
  const segmentIndex = (id: string) => String(segments.indexOf(id) + 1).padStart(2, "0");
  const navKey: Record<string, TextKey> = {
    match: "bc.nav.match",
    last: "bc.nav.last",
    deserved: "bc.nav.deserved",
    form: "bc.nav.form",
    dna: "bc.nav.dna",
    season: "bc.nav.season",
    attack: "bc.nav.attack",
    defence: "bc.nav.defence",
    press: "bc.nav.press",
    splits: "bc.nav.splits",
  };
  const lastCrest = last ? (lastFixture?.opponent?.logoUrl ?? crestOf(last.opponent)) : null;
  const lastRows: TapeRow[] = last
    ? [
        { key: "bc.lm.xg", us: last.report.team.xg, them: last.report.opponent.xg, places: 2 },
        { key: "bc.lm.shots", us: last.report.team.shots, them: last.report.opponent.shots, places: 0 },
        { key: "bc.lm.onTarget", us: last.report.team.shotsOnTarget, them: last.report.opponent.shotsOnTarget, places: 0 },
        { key: "bc.lm.big", us: last.report.team.bigChances, them: last.report.opponent.bigChances, places: 0 },
        { key: "bc.lm.box", us: last.report.team.touchesInOppositionBox, them: last.report.opponent.touchesInOppositionBox, places: 0 },
        { key: "bc.lm.possession", us: last.report.team.possession, them: last.report.opponent.possession, places: 0, suffix: "%" },
      ]
    : [];
  const coachName = coach.coach;
  const rotationCore = coach.mostStarted.slice(0, 6);
  const before = momentum.before;

  return (
    <div className="bc" data-surface="dark">
      {/* ---------- Hero ---------- */}
      <section className="bc-hero" aria-labelledby="bc-title">
        <Image src={STADIUM_PHOTO.src} alt="" fill priority sizes="100vw" className="bc-hero-photo" />
        <div className="page-gutter bc-hero-inner">
          {next?.opponent ? (
            <>
              <p className="bc-kicker">
                <span className="bc-chip">
                  <Competition name={next.competition} />
                </span>
                <span>
                  <Kickoff date={next.kickoffAt} />
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <T k={next.isHome ? "insights.h2h.home" : "insights.h2h.away"} />
                </span>
              </p>
              <h1 id="bc-title" className="bc-matchup">
                <span className="bc-matchup-side">
                  <span className="bc-matchup-crest">
                    <Crest url={BARCA_CREST_URL} size={96} fit />
                  </span>
                  <span className="bc-matchup-name">
                    <Team name="Barça" />
                  </span>
                  <RankPlate row={usRow} />
                </span>
                <span className="bc-matchup-v">
                  <T k="bc.hero.v" />
                </span>
                <span className="bc-matchup-side" data-side="them">
                  <span className="bc-matchup-crest">
                    <Crest url={opponentCrest} size={96} fit />
                  </span>
                  <span className="bc-matchup-name">
                    <Team name={next.opponent.name} />
                  </span>
                  <RankPlate row={themRow} />
                </span>
              </h1>
              <div className="bc-hero-forms">
                {ourForm.length > 0 && <FormCrests results={ourForm} compact />}
                {theirForm.length > 0 && <FormCrests results={theirForm} compact />}
              </div>
              {stakes && <StakesStrip stakes={stakes} opponent={next.opponent.name} />}
            </>
          ) : (
            <>
              <h1 id="bc-title" className="bc-verdict-title">
                <T k={`insights.verdict.${momentum.verdict}`} />
              </h1>
              <p className="bc-seg-lede">
                <T k="bc.hero.none" />
              </p>
            </>
          )}
        </div>
      </section>

      {/* ---------- Jump bar ---------- */}
      <nav className="bc-jump" aria-labelledby="bc-jump-label">
        <span id="bc-jump-label" className="sr-only">
          <T k="bc.nav.label" />
        </span>
        <ol className="page-gutter">
          {segments.map((id) => (
            <li key={id}>
              <a href={`#${id}`}>
                <span aria-hidden="true">{segmentIndex(id)}</span> <T k={navKey[id] ?? "bc.nav.form"} />
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {hasData && last && missing.length > 0 && (
        <p className="page-gutter bc-fresh" role="note">
          <span className="bc-fresh-dot" aria-hidden="true" />
          <span>
            <TextWithTeam k="bc.fresh.upTo" opponent={last.opponent} /> (<MatchDay date={last.kickoffAt} />).{" "}
            <T k="bc.fresh.missing" /> <MatchList matches={missing} />. <T k="bc.fresh.why" />
          </span>
        </p>
      )}

      {hasData && (
        <p className="page-gutter bc-tiphint">
          <T k="bc.tip.hint" />
        </p>
      )}
      <TipLayer />

      {!hasData && (
        <p className="page-gutter bc-seg-lede">
          <T k="insights.tactics.empty" />
        </p>
      )}

      {/* ---------- How to beat them ---------- */}
      {hasMatchSegment && next?.opponent && theirStyle && theirConceding && (
        <Segment
          id="match"
          index={segmentIndex("match")}
          title={<TextWithTeam k="bc.match.title" opponent={next.opponent.name} />}
          lede={<TextWithTeam k="bc.match.lede" opponent={next.opponent.name} vars={{ ours: barca.length, theirs: scouted.length }} />}
        >
          <div className="bc-grid bc-grid-2">
            <Card title={<T k="bc.tape.title" />} note={<T k="bc.tape.note" />}>
              <Tape rows={tapeRows(theirStyle)} opponent={next.opponent.name} opponentCrest={opponentCrest} />
            </Card>
            {dangerman && <Dangerman player={dangerman} matches={scouted.length} />}
          </div>

          {battles.length > 0 && (
            <Card
              title={<T k="bc.battles.title" />}
              note={<TextWithTeam k="bc.battles.note" opponent={next.opponent.name} vars={{ count: scouted.length }} />}
              className="bc-card-wide"
            >
              <div className="bc-battles">
                {battles.map((battle) => (
                  <BattleCard key={battle.flank} battle={battle} photos={photos} />
                ))}
              </div>
            </Card>
          )}

          <div className="bc-grid bc-grid-2">
            <Card
              title={<TextWithTeam k="bc.leak.title" opponent={next.opponent.name} />}
              note={<T k="bc.leak.note" vars={{ count: scouted.length }} />}
              tone="blue"
            >
              <ConcedingBigs conceding={theirConceding} />
              <div className="bc-split">
                <figure className="bc-figure" aria-labelledby="bc-their-shots">
                  <figcaption id="bc-their-shots" className="sr-only">
                    <TextWithTeam k="bc.leak.title" opponent={next.opponent.name} />
                  </figcaption>
                  <ShotDots shots={theirConceding.shots} side="against" labelledBy="bc-their-shots" />
                  <ShotKey />
                </figure>
                <div>
                  <h4 className="bc-subhead">
                    <T k="bc.goals.title" />
                  </h4>
                  <GoalTypes conceding={theirConceding} />
                  <h4 className="bc-subhead">
                    <T k="bc.spell.title" />
                  </h4>
                  <Spells conceding={theirConceding} />
                </div>
              </div>
            </Card>
            {h2h && (
              <Card title={<T k="tac.scout.h2h" />} note={<T k="insights.h2h.note" vars={{ total: h2h.total, since: h2h.since }} />}>
                <div className="bc-h2h">
                  {(
                    [
                      ["W", h2h.wins, "stats.wins"],
                      ["D", h2h.draws, "stats.draws"],
                      ["L", h2h.losses, "stats.defeats"],
                    ] as const
                  ).map(([part, count, label]) => (
                    <div key={part} data-part={part} style={{ flexGrow: Math.max(count, 1) } as CSSProperties}>
                      <span className="bc-h2h-count">{count}</span>
                      <span className="bc-h2h-label">
                        <T k={label} />
                      </span>
                    </div>
                  ))}
                </div>
                <h4 className="bc-subhead">
                  <T k="insights.h2h.recent" />
                </h4>
                <MeetingList meetings={h2h.latest.slice(0, 4)} />
              </Card>
            )}
          </div>
        </Segment>
      )}

      {/* ---------- The last match ---------- */}
      {hasData && last && showLast && (
        <Segment
          id="last"
          index={segmentIndex("last")}
          title={<T k="bc.last.title" />}
          lede={
            <>
              {lastFixture && (
                <>
                  <Competition name={lastFixture.competition} /> ·{" "}
                </>
              )}
              <MatchDay date={last.kickoffAt} /> · <TextWithTeam k="bc.last.lede" opponent={last.opponent} />
            </>
          }
        >
          <div className="bc-grid bc-grid-2">
            {race && (
              <Card title={<T k="bc.race.title" />} note={<T k="bc.race.note" />} tone="gold">
                <figure className="bc-figure an-figure" aria-labelledby="an-race-caption">
                  <figcaption id="an-race-caption" className="sr-only">
                    <TextWithTeam k="bc.race.caption" opponent={last.opponent} />
                  </figcaption>
                  <RaceChart race={race} labelledBy="an-race-caption" />
                  <RaceLegend opponent={last.opponent} />
                </figure>
                {race.goals.length > 0 && <GoalList race={race} opponent={last.opponent} />}
              </Card>
            )}
            <Card title={<T k="bc.odds.title" />} note={<T k="bc.odds.note" />}>
              <MatchHead opponent={last.opponent} opponentCrest={lastCrest} goalsFor={last.goalsFor} goalsAgainst={last.goalsAgainst} />
              {lastOdds && (
                <>
                  <OddsBar odds={lastOdds} />
                  <OddsVerdictLine goalsFor={last.goalsFor} goalsAgainst={last.goalsAgainst} odds={lastOdds} />
                </>
              )}
              <h4 className="bc-subhead">
                <T k="bc.lm.numbers" />
              </h4>
              <Tape rows={lastRows} opponent={last.opponent} opponentCrest={lastCrest} />
            </Card>
          </div>
          {stars.length > 0 && (
            <Card title={<T k="bc.stars.title" />} note={<T k="bc.stars.note" />} className="bc-card-wide">
              <Stars players={stars} photos={photos} />
            </Card>
          )}
        </Segment>
      )}

      {/* ---------- Deserved? ---------- */}
      {hasData && deserved.matches.length > 0 && (
        <Segment
          id="deserved"
          index={segmentIndex("deserved")}
          title={<T k="bc.deserved.title" />}
          lede={<T k="bc.deserved.lede" vars={{ count: deserved.matches.length }} />}
        >
          <DeservedBigs deserved={deserved} />
          <div className="bc-grid bc-grid-2">
            <Card title={<T k="bc.xpts.chart.title" />} note={<T k="bc.xpts.chart.note" />} tone="gold">
              <span id="an-xpts-title" className="sr-only">
                <T k="bc.xpts.chart.title" />
              </span>
              <DeservedChart deserved={deserved} crestOf={crestOf} />
              <DeservedKey />
              <DeservedCallout deserved={deserved} />
              <LuckLines deserved={deserved} />
            </Card>
            {xgTrend.points.length >= 2 && (
              <Card title={<T k="bc.xgtrend.title" />} note={<T k="bc.xgtrend.note" vars={{ window: XG_TREND_WINDOW }} />} tone="blue">
                <figure className="bc-figure an-figure" aria-labelledby="an-trend-caption">
                  <figcaption id="an-trend-caption" className="sr-only">
                    <T k="bc.xgtrend.title" />
                  </figcaption>
                  <TrendChart trend={xgTrend} labelledBy="an-trend-caption" />
                  <TrendKey />
                </figure>
                <TrendCallout trend={xgTrend} />
              </Card>
            )}
          </div>
        </Segment>
      )}

      {/* ---------- Form ---------- */}
      {hasData && (
        <Segment
          id="form"
          index={segmentIndex("form")}
          title={<T k="bc.form.title" />}
          lede={
            before ? (
              <T k="bc.form.lede" vars={{ window: FORM_WINDOW, count: before.matches }} />
            ) : (
              <T k="insights.reason.early" vars={{ min: FORM_MIN_MATCHES }} />
            )
          }
        >
          <div className="bc-grid bc-grid-form">
            <Card title={<T k="bc.trend.title" />} tone="gold">
              <p className="bc-verdict" data-verdict={momentum.verdict}>
                <T k={`insights.verdict.${momentum.verdict}`} />
              </p>
              {momentum.run && (
                <p className="bc-run">
                  <T k={`insights.run.${momentum.run.kind}`} vars={{ count: momentum.run.length }} />
                </p>
              )}
              {trends.length > 0 && (
                <table className="bc-trends">
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="sr-only">
                          <T k="bc.trend.title" />
                        </span>
                      </th>
                      <th scope="col">
                        <T k="bc.trend.before" />
                      </th>
                      <th scope="col">
                        <T k="bc.trend.recent" vars={{ window: FORM_WINDOW }} />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {trends.map((trend) => (
                      <tr key={trend.key}>
                        <th scope="row">
                          <T k={`bc.trend.${trend.key}`} />
                        </th>
                        <td dir="ltr">{trend.key === "points" ? trend.before.toFixed(1) : trend.before.toFixed(2)}</td>
                        <td dir="ltr" data-better={trend.better === null ? "same" : trend.better ? "up" : "down"}>
                          {trend.key === "points" ? trend.recent.toFixed(1) : trend.recent.toFixed(2)}
                          <span className="sr-only">
                            {" "}
                            <T k={trend.better === null ? "bc.trend.same" : trend.better ? "bc.trend.better" : "bc.trend.worse"} />
                          </span>
                          <span className="bc-trend-arrow" aria-hidden="true">
                            {trend.better === null ? "" : trend.recent > trend.before ? "▲" : "▼"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>

            <Card
              title={<T k="bc.hot.title" />}
              note={
                <T
                  k="bc.hot.note"
                  vars={{
                    window: FORM_WINDOW,
                    minutes: FORM_RATING_MIN_MINUTES,
                    swing: FORM_RATING_SWING,
                    hot: FORM_HOT_MIN_RATING.toFixed(1),
                    cold: FORM_COLD_MAX_RATING.toFixed(1),
                  }}
                />
              }
              tone="garnet"
            >
              {swings.rising.length > 0 ? (
                <ol className="bc-swings">
                  {swings.rising.map((swing) => (
                    <SwingCard key={swing.id} swing={swing} photo={photos.get(swing.name) ?? null} direction="up" />
                  ))}
                </ol>
              ) : (
                <p className="bc-card-note">
                  <T k="bc.hot.none" />
                </p>
              )}
              <h4 className="bc-subhead bc-subhead-cold">
                <T k="bc.cold.title" />
              </h4>
              {swings.falling.length > 0 ? (
                <ol className="bc-swings">
                  {swings.falling.map((swing) => (
                    <SwingCard key={swing.id} swing={swing} photo={photos.get(swing.name) ?? null} direction="down" />
                  ))}
                </ol>
              ) : (
                <p className="bc-card-note">
                  <T k="bc.cold.none" vars={{ cold: FORM_COLD_MAX_RATING.toFixed(1) }} />
                </p>
              )}
            </Card>

            <Card title={<T k="bc.finish.title" />} note={<T k="bc.finish.note" vars={{ shots: FINISHING_MIN_SHOTS }} />}>
              {style.finishing && (
                <p className="bc-callout">
                  <TextWithTeam k="tac.finishing.body" opponent="Barça" vars={{ goals: style.finishing.goals, xg: style.finishing.xg.toFixed(1) }} />{" "}
                  <T
                    k={`tac.finishing.${tone(style.finishing.goals - style.finishing.xg)}`}
                    vars={{ diff: Math.abs(style.finishing.goals - style.finishing.xg).toFixed(1) }}
                  />
                </p>
              )}
              <h4 className="bc-subhead">
                <T k="bc.finish.above" />
              </h4>
              {finishing.above.length > 0 ? (
                <FinisherList finishers={finishing.above} photos={photos} />
              ) : (
                <p className="bc-card-note">
                  <T k="bc.finish.none" vars={{ gap: FINISHING_MIN_GAP }} />
                </p>
              )}
              {finishing.below.length > 0 && (
                <>
                  <h4 className="bc-subhead">
                    <T k="bc.finish.below" />
                  </h4>
                  <FinisherList finishers={finishing.below} photos={photos} />
                </>
              )}
            </Card>
          </div>
        </Segment>
      )}

      {/* ---------- Fingerprints ---------- */}
      {hasData && (
        <Segment
          id="dna"
          index={segmentIndex("dna")}
          title={
            coachName ? <TextWithPeople k="bc.dna.title" people={{ coach: coachName }} short /> : <T k="bc.nav.dna" />
          }
          lede={
            theirStyle && next?.opponent ? (
              <TextWithTeam k="bc.dna.lede" opponent={next.opponent.name} vars={{ count: style.matches, theirs: scouted.length }} />
            ) : (
              <T k="bc.dna.ledeAlone" vars={{ count: style.matches }} />
            )
          }
        >
          <div className="bc-plates">
            {style.fieldTilt !== null && (
              <Plate
                title="bc.dna.tilt.title"
                value={`${style.fieldTilt}%`}
                label={<T k="bc.dna.tilt.label" />}
                picture={<TiltPicture share={style.fieldTilt} />}
                body={<T k="bc.dna.tilt.body" vars={{ share: style.fieldTilt }} />}
                versus={
                  <Versus
                    opponent={next?.opponent?.name ?? null}
                    value={theirStyle?.fieldTilt === null || !theirStyle ? null : `${theirStyle.fieldTilt}%`}
                  />
                }
              />
            )}
            {style.offsidesWon !== null && (
              <Plate
                title="bc.dna.line.title"
                value={style.offsidesWon.toFixed(1)}
                label={<T k="bc.dna.line.label" />}
                picture={
                  shape.lineHeight !== null && shape.length !== null ? (
                    <figure className="bc-block" aria-labelledby="bc-block-caption">
                      <figcaption id="bc-block-caption" className="sr-only">
                        <T k="bc.dna.line.title" />
                      </figcaption>
                      <BlockMap lineHeight={shape.lineHeight} length={shape.length} labelledBy="bc-block-caption" />
                    </figure>
                  ) : undefined
                }
                body={shape.lineHeight !== null ? <T k="bc.dna.line.body" vars={{ height: shape.lineHeight }} /> : null}
                versus={
                  <Versus
                    opponent={next?.opponent?.name ?? null}
                    value={theirStyle?.offsidesWon === null || !theirStyle ? null : theirStyle.offsidesWon.toFixed(1)}
                  />
                }
              />
            )}
            {style.ppda !== null && (
              <Plate
                title="bc.dna.press.title"
                value={style.ppda.toFixed(1)}
                label={<T k="bc.dna.press.label" />}
                picture={<PressingPicture ppda={style.ppda} />}
                body={<T k="bc.dna.press.body" vars={{ accuracy: style.opponentPassAccuracy ?? "–" }} />}
                versus={
                  <Versus opponent={next?.opponent?.name ?? null} value={theirStyle?.ppda === null || !theirStyle ? null : theirStyle.ppda.toFixed(1)} />
                }
              />
            )}
            <Plate
              title="bc.dna.rotation.title"
              value={String(coach.distinctElevens)}
              label={<T k="bc.dna.rotation.label" />}
              body={
                <>
                  <T k="bc.dna.rotation.body" vars={{ count: coach.matches, players: coach.playersUsed }} />
                </>
              }
              picture={
                <>
                <p className="bc-subhead">
                  <T k="tac.coach.core" />
                </p>
                <ol className="bc-core">
                  {rotationCore.map((player) => (
                    <li key={player.name}>
                      <Face name={player.name} photo={photos.get(player.name) ?? null} size={36} />
                      <span className="bc-core-name">
                        <Person name={player.name} short />
                      </span>
                      <span className="bc-core-starts" dir="ltr">
                        {player.starts}/{coach.matches}
                      </span>
                    </li>
                  ))}
                </ol>
                </>
              }
            />
          </div>

          {shape.matches > 0 && (
            <Card
              title={<T k="bc.shape.title" />}
              note={<TextWithTeam k="tac.shape.note" opponent="Barça" as="team" vars={{ count: shape.matches }} />}
              className="bc-card-wide"
            >
              <ShapeBoard shape={shape} photos={photos} />
            </Card>
          )}

          {gameStates.matches > 0 && (
            <Card title={<T k="bc.state.title" />} note={<T k="bc.state.note" vars={{ count: gameStates.matches }} />} className="bc-card-wide" tone="garnet">
              <GameStateTable states={gameStates} />
              <GameStateCallout states={gameStates} />
            </Card>
          )}
        </Segment>
      )}

      {/* ---------- The player-of-the-season race ---------- */}
      {segments.includes("season") && (
        <Segment id="season" index={segmentIndex("season")} title={<T k="bc.srace.title" />} lede={<T k="bc.srace.lede" />}>
          <Card note={<T k="bc.srace.note" vars={{ count: seasonRace.matches.length }} />} className="bc-card-wide" tone="gold">
            <SeasonRace
              data={{
                matches: seasonRace.matches.map((m) => ({ opponent: m.opponent, date: m.kickoffAt.toISOString() })),
                players: seasonRace.players.map((p) => ({
                  name: p.name,
                  photo: photos.get(p.name) ?? null,
                  ga: p.ga,
                  xgxa: p.xgxa.map((v) => Math.round(v * 100) / 100),
                })),
              }}
            />
          </Card>
        </Segment>
      )}

      {/* ---------- Attack ---------- */}
      {hasData && (
        <Segment id="attack" index={segmentIndex("attack")} title={<T k="bc.att.title" />} lede={<T k="bc.att.lede" vars={{ count: attack.matches }} />}>
          <AttackBigs attack={attack} />
          <div className="bc-grid bc-grid-2">
            <Card title={<T k="bc.att.map" />}>
              <AttackMap attack={attack} />
            </Card>
            <Card title={<T k="bc.goals.title" />}>
              <ScoredTypes attack={attack} />
              <h4 className="bc-subhead">
                <T k="bc.att.spell.title" />
              </h4>
              <p className="bc-card-note">
                <T k="bc.att.spell.note" />
              </p>
              <ScoredSpells attack={attack} />
              {attack.lanes && (
                <>
                  <h4 className="bc-subhead">
                    <T k="bc.lanes.title" />
                  </h4>
                  <p className="bc-card-note">
                    <T k="bc.lanes.note" vars={{ count: attack.laneMatches }} />
                  </p>
                  <LanesStrip lanes={attack.lanes} />
                </>
              )}
            </Card>
          </div>
          {drivers.length > 0 && (
            <Card title={<T k="bc.drivers.title" />} note={<T k="bc.drivers.note" vars={{ minutes: DRIVERS_MIN_MINUTES }} />} className="bc-card-wide" tone="blue">
              <Drivers drivers={drivers} photos={photos} />
              <DriversKey />
            </Card>
          )}
        </Segment>
      )}

      {/* ---------- Defending ---------- */}
      {hasData && (
        <Segment id="defence" index={segmentIndex("defence")} title={<T k="bc.def.title" />} lede={<T k="bc.def.lede" vars={{ count: conceding.matches }} />}>
          <div className="bc-bigs bc-bigs-wide">
            <Big value={String(conceding.conceded)} label={<T k="bc.def.conceded" />} accent />
            <Big value={String(conceding.cleanSheets)} label={<T k="bc.leak.cleanSheets" />} />
            <Big value={fixed(conceding.shotsAgainst, 1)} label={<T k="bc.leak.shots" />} />
            <Big value={fixed(conceding.xgAgainst, 2)} label={<T k="bc.leak.xg" />} />
            <Big value={fixed(conceding.xgPerShot, 2)} label={<T k="bc.def.xgPerShot" />} hint={<T k="bc.def.xgPerShotHint" />} />
          </div>
          <div className="bc-grid bc-grid-2">
            <Card title={<T k="bc.def.map" />}>
              <figure className="bc-figure" aria-labelledby="bc-our-shots">
                <figcaption id="bc-our-shots" className="sr-only">
                  <T k="bc.def.map" />
                </figcaption>
                <ShotDots shots={conceding.shots} side="against" labelledBy="bc-our-shots" />
                <ShotKey />
              </figure>
            </Card>
            <Card title={<T k="bc.goals.title" />}>
              <GoalTypes conceding={conceding} />
              <h4 className="bc-subhead">
                <T k="bc.spell.title" />
              </h4>
              <p className="bc-card-note">
                <T k="bc.spell.note" />
              </p>
              <Spells conceding={conceding} />
              {style.keeping && (
                <p className="bc-callout">
                  <T k="tac.keeping.body" vars={{ conceded: style.keeping.conceded, xg: style.keeping.xg.toFixed(1) }} />{" "}
                  <T
                    k={`tac.keeping.${tone(style.keeping.xg - style.keeping.conceded)}`}
                    vars={{ diff: Math.abs(style.keeping.xg - style.keeping.conceded).toFixed(1) }}
                  />
                </p>
              )}
              <h4 className="bc-subhead">
                <T k="bc.def.leads" />
              </h4>
              <LeadLine state={state} />
            </Card>
          </div>
        </Segment>
      )}

      {/* ---------- Winning the ball back ---------- */}
      {segments.includes("press") && (
        <Segment id="press" index={segmentIndex("press")} title={<T k="bc.press.title" />} lede={<T k="bc.press.lede" vars={{ count: pressing.matches.length }} />}>
          <PressBigs pressing={pressing} ppda={style.ppda} />
          <div className="bc-grid bc-grid-2">
            <Card title={<span id="an-ppda-title"><T k="bc.press.chart" /></span>} note={<T k="bc.press.chartNote" />}>
              <PpdaChart pressing={pressing} crestOf={crestOf} />
              <PressCallout pressing={pressing} />
            </Card>
            {pressing.winners.length > 0 && (
              <Card title={<T k="bc.press.winners" />} note={<T k="bc.press.winnersNote" vars={{ minutes: BALL_WINNERS_MIN_MINUTES }} />} tone="blue">
                <BallWinners pressing={pressing} photos={photos} />
                <BallWinnersKey />
              </Card>
            )}
          </div>
        </Segment>
      )}

      {/* ---------- Home, away, La Liga, Europe ---------- */}
      {segments.includes("splits") && (
        <Segment id="splits" index={segmentIndex("splits")} title={<T k="bc.split.title" />} lede={<T k="bc.split.lede" />}>
          <div className="bc-grid bc-grid-2">
            <Card title={<span id="an-split-place"><T k="bc.split.place.title" /></span>}>
              <SplitTable splits={splits} pair={["home", "away"]} labelledBy="an-split-place" />
              <SplitCallout splits={splits} pair={["home", "away"]} />
            </Card>
            <Card title={<span id="an-split-comp"><T k="bc.split.comp.title" /></span>} note={<T k="bc.split.note" />}>
              <SplitTable splits={splits} pair={["league", "europe"]} labelledBy="an-split-comp" />
              <SplitCallout splits={splits} pair={["league", "europe"]} />
            </Card>
          </div>
        </Segment>
      )}

      <p className="page-gutter bc-source">
        <T k="insights.source" />
      </p>
    </div>
  );
}
