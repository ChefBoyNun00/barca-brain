"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import type { SquadPlayer } from "@/domain/home";
import { useT } from "@/i18n/language";
import { Reveal } from "../insights/brain/Scroll";
import { getJersey } from "../squad/jersey-data";
import { ShirtBack } from "../squad/ShirtBack";
import { getPlayerTotals } from "../squad/squad-stats";
import { HomeCard } from "./HomeCard";

const LEADERS = 5;

/** The five leading scorers in every competition: the first with the whole shirt, the rest measured
 * against them. */
export function TopScorers({ squad }: { squad: SquadPlayer[] }) {
  const t = useT();
  const leaders = squad
    .map((player) => ({ player, goals: getPlayerTotals(player).goals }))
    .filter(({ goals }) => goals > 0)
    .sort((a, b) => b.goals - a.goals || a.player.name.localeCompare(b.player.name))
    .slice(0, LEADERS);
  if (leaders.length === 0) return null;

  return (
    <HomeCard id="ov-scorers" title={t("stats.scorers")} more={{ href: "/squad", label: "nav.squad" }}>
      <Reveal className="ts-race">
        <ol className="ts">
          {leaders.map(({ player, goals }, index) => (
            <li key={player.id} style={{ "--share": goals / leaders[0]!.goals, "--i": index } as CSSProperties}>
              <Link href={`/squad/${player.id}`} className="ts-player">
                <ShirtBack jersey={getJersey(player)} keeper={player.position === "GK"} className="ts-shirt" />
                <bdi className="ts-name">{player.name}</bdi>
                <span className="ts-goals">
                  {goals} <small>{t("player.goals")}</small>
                </span>
                {index > 0 && <span className="ts-bar" aria-hidden="true" />}
              </Link>
            </li>
          ))}
        </ol>
      </Reveal>
    </HomeCard>
  );
}
