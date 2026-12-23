"use client";

import Link from "next/link";
import type { SquadPlayer } from "@/domain/home";
import { useT } from "@/i18n/language";
import { getJersey } from "../squad/jersey-data";
import { ShirtBack } from "../squad/ShirtBack";
import { getPlayerTotals } from "../squad/squad-stats";
import { HomeCard } from "./HomeCard";

const LEADERS = 3;

/** The three leading scorers, every competition, each beside their own shirt. */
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
      <ol className="ts">
        {leaders.map(({ player, goals }) => (
          <li key={player.id}>
            <Link href={`/squad/${player.id}`} className="ts-player">
              <ShirtBack jersey={getJersey(player)} keeper={player.position === "GK"} className="ts-shirt" />
              <span className="ts-goals">
                {goals}
                <small>{t("player.goals")}</small>
              </span>
              <bdi className="ts-name">{player.name}</bdi>
            </Link>
          </li>
        ))}
      </ol>
    </HomeCard>
  );
}
