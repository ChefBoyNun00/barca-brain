import Link from "next/link";
import type { SquadPlayer } from "@/domain/home";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import type { AssistSource } from "../squad/fotmob-assists";
import { getJersey } from "../squad/jersey-data";
import { getPlayerTotals } from "../squad/squad-stats";

const TOP_PLAYERS = 5;

type LeadersProps = {
  title: TextKey;
  note?: TextKey;
  players: SquadPlayer[];
  pick: (player: SquadPlayer) => number;
};

function Leaders({ title, note, players, pick }: LeadersProps) {
  const ranked = players
    .map((player) => ({ player, value: pick(player) }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value || a.player.name.localeCompare(b.player.name))
    .slice(0, TOP_PLAYERS);
  if (ranked.length === 0) return null;
  return (
    <section className="ov-card">
      {/* h2: it sits straight under the Squad page's h1. */}
      <h2 className="ov-title">
        <T k={title} />
      </h2>
      <ol className="sl">
        {ranked.map(({ player, value }) => (
          <li key={player.id}>
            <Link href={`/squad/${player.id}`}>
              <span className="sl-number">{getJersey(player).number ?? "–"}</span>
              <bdi className="sl-name">{player.name}</bdi>
              <span className="sl-value">{value}</span>
            </Link>
          </li>
        ))}
      </ol>
      {note && (
        <p className="section-note">
          <T k={note} />
        </p>
      )}
    </section>
  );
}

/** Top scorers and assists, under the squad (they used to sit on the /stats page). */
export function SquadLeaders({ squad, assistSource }: { squad: SquadPlayer[]; assistSource: AssistSource }) {
  if (squad.length === 0) return null;
  return (
    <div className="ov-grid">
      <Leaders title="stats.scorers" players={squad} pick={(player) => getPlayerTotals(player).goals} />
      <Leaders
        title="stats.assists"
        // Says where the count comes from; the old source misses assists by players who never scored.
        note={assistSource === "fotmob" ? "stats.assistsFotmob" : "stats.assistsNote"}
        players={squad}
        pick={(player) => getPlayerTotals(player).assists ?? 0}
      />
    </div>
  );
}
