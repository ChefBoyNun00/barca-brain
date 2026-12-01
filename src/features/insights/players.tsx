// Player cards for the Players tab and the scouting report: where he plays (a small pitch with his
// average position), what he is for (traits), and the per-90 numbers that matter for his position,
// each bar measured against the best in the squad.

import type { CSSProperties } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { slug } from "./faces";
import { Face } from "./Face";
import { Pitch, shortNames } from "./pitch";
import { PLAYER_GROUPS, type PlayerGroup } from "./player-groups";
import { PlayerFilter } from "./PlayerFilter";
import { Sheet, SheetButton } from "./Sheet";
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

/** The id of a player's sheet. `side` keeps Barça's players and the opponent's apart. */
export const playerSheetId = (side: string, name: string) => `${side}-player-${slug(name)}`;

/** The one number a tile shows: what the player is for, by position. */
function headline(player: PlayerProfile): { key: TextKey; value: string } | null {
  switch (groupOf(player.position)) {
    case "attack":
      return { key: "tac.tile.attack", value: (player.per90.xg + player.per90.xa).toFixed(2) };
    case "midfield":
      return { key: "tac.tile.midfield", value: player.per90.chancesCreated.toFixed(1) };
    case "defence":
      return { key: "tac.tile.defence", value: player.per90.ballWins.toFixed(1) };
    case "keeper":
      return player.passAccuracy === null ? null : { key: "tac.tile.keeper", value: `${player.passAccuracy}%` };
  }
}

/** Every player's full card, each in its own sheet. Rendered once, opened from tiles and the pitch. */
export function PlayerSheets({
  players,
  photos,
  side,
  tone,
}: {
  players: PlayerProfile[];
  photos: Map<string, string>;
  side: string;
  tone?: "opponent";
}) {
  const best = bests(players);
  return (
    <>
      {players.map((player) => (
        <Sheet
          key={player.name}
          id={playerSheetId(side, player.name)}
          title={player.name}
          kicker={player.position ? <T k={`tac.pos.${player.position}`} /> : undefined}
          picture={<Face name={player.name} photo={photos.get(player.name) ?? null} size={64} tone={tone} />}
        >
          <PlayerCard player={player} best={best} />
        </Sheet>
      ))}
    </>
  );
}

/** A compact grid of faces: name, position and one number each. Tap one for the full card. */
export function PlayerTiles({
  players,
  photos,
  side,
  tone,
  filter = false,
}: {
  players: PlayerProfile[];
  photos: Map<string, string>;
  side: string;
  tone?: "opponent";
  filter?: boolean;
}) {
  const names = shortNames(players.map((player) => player.name));
  const grid = (
    <ul className="ins-tiles-grid">
      {players.map((player) => {
        const main = headline(player);
        return (
          <li key={player.name} className="ins-player-tile" data-group={groupOf(player.position)}>
            <SheetButton target={playerSheetId(side, player.name)} className="ins-player-tile-button">
              <Face name={player.name} photo={photos.get(player.name) ?? null} size={56} tone={tone} />
              <span className="ins-player-tile-name">{names.get(player.name) ?? player.name}</span>
              {player.position && (
                <span className="ins-player-tile-pos">
                  <T k={`tac.pos.${player.position}`} />
                </span>
              )}
              {main && (
                <span className="ins-player-tile-stat">
                  <T k={main.key} vars={{ value: main.value }} />
                </span>
              )}
            </SheetButton>
          </li>
        );
      })}
    </ul>
  );
  if (!filter) return grid;
  const groups = PLAYER_GROUPS.filter((group) => players.some((player) => groupOf(player.position) === group));
  return <PlayerFilter groups={groups}>{grid}</PlayerFilter>;
}

/** Full cards one after another, each under a face and a name: for the scouting report's sheet. */
export function PlayerCardList({ players, photos, tone }: { players: PlayerProfile[]; photos: Map<string, string>; tone?: "opponent" }) {
  const best = bests(players);
  return (
    <div className="ins-card-list">
      {players.map((player) => (
        <section key={player.name} className="ins-card-list-item">
          <div className="ins-card-list-head">
            <Face name={player.name} photo={photos.get(player.name) ?? null} size={48} tone={tone} />
            <div>
              <h3 className="ins-player-name">{player.name}</h3>
              {player.position && (
                <p className="ins-chart-note">
                  <T k={`tac.pos.${player.position}`} />
                </p>
              )}
            </div>
          </div>
          <PlayerCard player={player} best={best} />
        </section>
      ))}
    </div>
  );
}
