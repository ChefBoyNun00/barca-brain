import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { SquadPlayer } from "@/domain/home";
import { T } from "@/i18n/language";
import { getJersey } from "../../squad/jersey-data";
import { ShirtBack } from "../../squad/ShirtBack";
import type { PlayerLine } from "../brain/dossier";
import { Person } from "../Person";
import { SceneCount } from "./SceneCount";
import { SceneHead } from "./SceneHead";

/** Barça's scorers: the top one large, the rest in a list with goals and assists on one bar. Each opens the player's page. */
export function Winners({ players, squad }: { players: PlayerLine[]; squad: Map<string, SquadPlayer> }) {
  const most = Math.max(1, ...players.map((player) => player.goals + (player.assists ?? 0)));
  const [star, ...rest] = players;
  if (!star) return null;
  const shirt = (player: PlayerLine) => {
    const known = squad.get(player.name);
    return <ShirtBack jersey={getJersey(known ?? player)} keeper={known?.position === "GK"} className="iv-shirt" />;
  };
  return (
    <>
      <SceneHead
        id="players"
        title={<T k="dossier.players.title" />}
        info={
          <p>
            <T k="dossier.players.note" />
          </p>
        }
      />
      <div className="iv-winners">
        <PlayerLink player={squad.get(star.name)} className="iv-star">
          {shirt(star)}
          <span className="iv-star-text">
            <strong>
              <Person name={star.name} />
            </strong>
            <span className="iv-star-goals">
              <b dir="ltr">
                <SceneCount text={String(star.goals)} />
              </b>
              <T k="dossier.players.goals" />
            </span>
            <More player={star} />
          </span>
        </PlayerLink>
        <ol className="iv-chasers">
          {rest.map((player, i) => (
            <li key={player.name} style={{ "--i": i } as CSSProperties}>
              <PlayerLink player={squad.get(player.name)} className="iv-chaser">
                {shirt(player)}
                <strong>
                  <Person name={player.name} />
                </strong>
                <b dir="ltr">{player.goals}</b>
                <span className="iv-winner-bar" aria-hidden="true">
                  <i style={{ "--to": player.goals / most } as CSSProperties} />
                  <i style={{ "--to": (player.assists ?? 0) / most } as CSSProperties} />
                </span>
                <span className="iv-tall">
                  <More player={player} />
                </span>
              </PlayerLink>
            </li>
          ))}
        </ol>
      </div>
      <ul className="iv-legend" aria-hidden="true">
        <li data-mark="barca">
          <T k="player.goals" />
        </li>
        <li data-mark="assists">
          <T k="player.assists" />
        </li>
      </ul>
    </>
  );
}

function PlayerLink({
  player,
  className,
  children,
}: {
  player: SquadPlayer | undefined;
  className: string;
  children: ReactNode;
}) {
  return player ? (
    <Link href={`/squad/${player.id}`} className={className}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

/** "4 assists · in on 38% of the goals" */
function More({ player }: { player: PlayerLine }) {
  return (
    <span className="iv-winner-more">
      {player.assists !== null && (
        <>
          <T k="dossier.players.assists" vars={{ assists: player.assists }} />
          {" · "}
        </>
      )}
      <T k="dossier.players.share" vars={{ share: Math.round(player.share * 100) }} />
    </span>
  );
}
