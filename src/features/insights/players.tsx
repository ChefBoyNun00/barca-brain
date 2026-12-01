// Player cards for the Players tab and the scouting report: where he plays (a small pitch with his
// average position), what he is for (traits), and the per-90 numbers that matter for his position,
// each bar measured against the best in the squad.

import type { CSSProperties } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { Face } from "./Face";
import { FocusRow } from "./MatchCentre";
import { Pitch } from "./pitch";
import type { PlayerGroup } from "./player-groups";
import type { PlayerProfile, Position } from "./tactics";

type Measure = { key: TextKey; value: (p: PlayerProfile) => number | null; places: number; suffix?: string };

const MEASURES: Record<PlayerGroup, Measure[]> = {
  attack: [
    { key: "tac.p.xg", value: (p) => p.per90.xg, places: 2 },
    { key: "tac.p.xa", value: (p) => p.per90.xa, places: 2 },
    { key: "tac.p.dribbles", value: (p) => p.per90.dribbles, places: 1 },
    { key: "tac.p.boxTouches", value: (p) => p.per90.boxTouches, places: 1 },
  ],
  midfield: [
    { key: "tac.p.finalThird", value: (p) => p.per90.finalThirdPasses, places: 1 },
    { key: "tac.p.chances", value: (p) => p.per90.chancesCreated, places: 1 },
    { key: "tac.p.ballWins", value: (p) => p.per90.ballWins, places: 1 },
    { key: "tac.p.passAccuracy", value: (p) => p.passAccuracy, places: 0, suffix: "%" },
  ],
  defence: [
    { key: "tac.p.ballWins", value: (p) => p.per90.ballWins, places: 1 },
    { key: "tac.p.recoveries", value: (p) => p.per90.recoveries, places: 1 },
    { key: "tac.p.finalThird", value: (p) => p.per90.finalThirdPasses, places: 1 },
    { key: "tac.p.aerials", value: (p) => p.per90.aerialsWon, places: 1 },
  ],
  keeper: [
    { key: "tac.p.passAccuracy", value: (p) => p.passAccuracy, places: 0, suffix: "%" },
    { key: "tac.p.touches", value: (p) => p.per90.touches, places: 0 },
  ],
};

export function groupOf(position: Position | null): PlayerGroup {
  if (position === "GK") return "keeper";
  if (position === "LB" || position === "CB" || position === "RB") return "defence";
  if (position === "DM" || position === "CM" || position === "LM" || position === "RM") return "midfield";
  return "attack";
}

/** The best value in the list for each measure, so bars compare players with the squad. */
function bests(players: PlayerProfile[]): Map<TextKey, number> {
  const result = new Map<TextKey, number>();
  for (const measures of Object.values(MEASURES)) {
    for (const measure of measures) {
      const best = Math.max(...players.map((p) => measure.value(p) ?? 0), 0.0001);
      result.set(measure.key, best);
    }
  }
  return result;
}

function PlayerCard({ player, best }: { player: PlayerProfile; best: Map<TextKey, number> }) {
  const measures = MEASURES[groupOf(player.position)];
  return (
    <article className="ins-player" data-group={groupOf(player.position)}>
      <div className="ins-player-head">
        <div>
          <p className="ins-chart-note">
            <T k="tac.p.minutes" vars={{ minutes: player.minutes, starts: player.starts }} />
          </p>
          {player.traits.length > 0 && (
            <ul className="ins-player-traits">
              {player.traits.map((trait) => (
                <li key={trait}>
                  <T k={`tac.trait.${trait}`} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {player.average && (
          <Pitch label={player.name} className="ins-pitch-mini">
            <circle cx={player.average.across * 68} cy={(1 - player.average.along) * 105} r={6.5} className="mini-dot" />
          </Pitch>
        )}
      </div>
      <dl className="ins-player-measures">
        {measures.map((measure) => {
          const value = measure.value(player);
          if (value === null) return null;
          return (
            <div key={measure.key}>
              <dt>
                <T k={measure.key} />
              </dt>
              <dd>
                <span className="ins-player-bar" aria-hidden="true">
                  <span style={{ "--w": `${(value / (best.get(measure.key) ?? 1)) * 100}%` } as CSSProperties} />
                </span>
                <span className="ins-player-value">
                  {value.toFixed(measure.places)}
                  {measure.suffix ?? ""}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
      <ul className="ins-player-notes">
        {(player.goals > 0 || player.assists > 0) && (
          <li>
            <T k="tac.p.contributions" vars={{ goals: player.goals, assists: player.assists }} />
          </li>
        )}
        {player.shooting && (
          <li>
            <T
              k="tac.p.shooting"
              vars={{
                left: player.shooting.left,
                right: player.shooting.right,
                head: player.shooting.head,
                box: player.shooting.insideBox,
              }}
            />
          </li>
        )}
        {player.favouriteTarget && player.favouriteTarget.perMatch >= 2 && (
          <li>
            <T k="tac.p.favourite" vars={{ name: player.favouriteTarget.name, count: player.favouriteTarget.perMatch }} />
          </li>
        )}
        {player.dribbleSuccess !== null && groupOf(player.position) === "attack" && (
          <li>
            <T k="tac.p.dribbleSuccess" vars={{ share: player.dribbleSuccess }} />
          </li>
        )}
        {player.duelSuccess !== null && groupOf(player.position) !== "keeper" && (
          <li>
            <T k="tac.p.duels" vars={{ share: player.duelSuccess }} />
          </li>
        )}
      </ul>
    </article>
  );
}

/** One player's profile: face, name and position over his full card. */
function Profile({
  player,
  best,
  photo,
  tone,
}: {
  player: PlayerProfile;
  best: Map<TextKey, number>;
  photo: string | null;
  tone?: "opponent";
}) {
  return (
    <section className="mc-profile">
      <div className="mc-person">
        <Face name={player.name} photo={photo} size={56} tone={tone} />
        <div>
          <h3 className="mc-person-name">{player.name}</h3>
          {player.position && (
            <p className="mc-person-meta">
              <T k={`tac.pos.${player.position}`} />
            </p>
          )}
        </div>
      </div>
      <PlayerCard player={player} best={best} />
    </section>
  );
}

/** Every player's profile, for the focus panel to choose from. */
export function playerProfiles(players: PlayerProfile[], photos: Map<string, string>) {
  const best = bests(players);
  return players.map((player) => ({
    name: player.name,
    node: <Profile player={player} best={best} photo={photos.get(player.name) ?? null} />,
  }));
}

/** Full profiles one after another: the scouting report's players to watch. */
export function PlayerCardList({ players, photos, tone }: { players: PlayerProfile[]; photos: Map<string, string>; tone?: "opponent" }) {
  const best = bests(players);
  return (
    <div className="mc-profile-list">
      {players.map((player) => (
        <Profile key={player.name} player={player} best={best} photo={photos.get(player.name) ?? null} tone={tone} />
      ))}
    </div>
  );
}

type Board = { key: TextKey; value: (p: PlayerProfile) => number | null; places: number; suffix?: string };

/** Attacking threat: expected goals plus expected assists, per 90 minutes. */
const XGXA_BOARD: Board = { key: "mc.board.xgxa", value: (p) => p.per90.xg + p.per90.xa, places: 2 };

/** The leaderboards on the Players tab: what each kind of player is for. */
export const BOARDS: Board[] = [
  { key: "mc.board.goalsAssists", value: (p) => p.goals + p.assists, places: 0 },
  XGXA_BOARD,
  { key: "mc.board.chances", value: (p) => p.per90.chancesCreated, places: 1 },
  { key: "mc.board.finalThird", value: (p) => p.per90.finalThirdPasses, places: 1 },
  { key: "mc.board.dribbles", value: (p) => p.per90.dribbles, places: 1 },
  { key: "mc.board.ballWins", value: (p) => p.per90.ballWins, places: 1 },
];

const SHOWN = 3;
const LONGEST = 10;

/**
 * A top-three list with faces, the leader's number in a filled pill; the rest of the top ten one
 * tap away. With `focus`, tapping a player shows his profile in the focus panel.
 */
export function Leaderboard({
  board,
  players,
  photos,
  tone,
  focus = true,
}: {
  board: Board;
  players: PlayerProfile[];
  photos: Map<string, string>;
  tone?: "opponent";
  focus?: boolean;
}) {
  const ranked = players
    .map((player) => ({ player, value: board.value(player) }))
    .filter((row): row is { player: PlayerProfile; value: number } => row.value !== null && row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, LONGEST);
  if (ranked.length === 0) return null;
  const row = ({ player, value }: (typeof ranked)[number], index: number) => {
    const content = (
      <>
        <span className="mc-rank">{index + 1}</span>
        <Face name={player.name} photo={photos.get(player.name) ?? null} size={32} tone={tone} />
        <span className="mc-list-name">{player.name}</span>
        <span className="mc-pill" data-lead={index === 0 ? "" : undefined}>
          {value.toFixed(board.places)}
          {board.suffix ?? ""}
        </span>
      </>
    );
    return (
      <li key={player.name}>
        {focus ? (
          <FocusRow name={player.name} className="mc-list-row">
            {content}
          </FocusRow>
        ) : (
          <span className="mc-list-row">{content}</span>
        )}
      </li>
    );
  };
  return (
    <div className="mc-board">
      <h3 className="mc-board-title">
        <T k={board.key} />
      </h3>
      <ol className="mc-list">{ranked.slice(0, SHOWN).map(row)}</ol>
      {ranked.length > SHOWN && (
        <details className="mc-more">
          <summary>
            <T k="mc.board.more" vars={{ count: ranked.length }} />
          </summary>
          <ol className="mc-list" start={SHOWN + 1}>
            {ranked.slice(SHOWN).map((entry, index) => row(entry, index + SHOWN))}
          </ol>
        </details>
      )}
    </div>
  );
}
