// Player cards for the Players tab and the scouting report: where he plays (a small pitch with his
// average position), what he is for (traits), and the per-90 numbers that matter for his position,
// each bar measured against the best in the squad.

import type { CSSProperties } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { Pitch } from "./pitch";
import { PLAYER_GROUPS, type PlayerGroup } from "./player-groups";
import { PlayerFilter } from "./PlayerFilter";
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

function groupOf(position: Position | null): PlayerGroup {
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
          <h4 className="ins-player-name">{player.name}</h4>
          <p className="ins-chart-note">
            {player.position && <T k={`tac.pos.${player.position}`} />} ·{" "}
            <T k="tac.p.minutes" vars={{ minutes: player.minutes, starts: player.starts }} />
          </p>
        </div>
        {player.average && (
          <Pitch label={player.name} className="ins-pitch-mini">
            <circle cx={player.average.across * 68} cy={(1 - player.average.along) * 105} r={6.5} className="mini-dot" />
          </Pitch>
        )}
      </div>
      {player.traits.length > 0 && (
        <ul className="ins-player-traits">
          {player.traits.map((trait) => (
            <li key={trait}>
              <T k={`tac.trait.${trait}`} />
            </li>
          ))}
        </ul>
      )}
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

export function PlayerCards({ players, filter = false }: { players: PlayerProfile[]; filter?: boolean }) {
  const best = bests(players);
  const grid = (
    <div className="ins-player-grid">
      {players.map((player) => (
        <PlayerCard key={player.name} player={player} best={best} />
      ))}
    </div>
  );
  if (!filter) return grid;
  const groups = PLAYER_GROUPS.filter((group) => players.some((player) => groupOf(player.position) === group));
  return <PlayerFilter groups={groups}>{grid}</PlayerFilter>;
}
