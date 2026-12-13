"use client";

import Link from "next/link";
import { DuoPhoto } from "@/components/DuoPhoto";
import type { SquadPlayer } from "@/domain/home";
import { useT } from "@/i18n/language";
import { getPlayerTotals } from "../squad/squad-stats";
import { HomeCard } from "./HomeCard";

const LEADERS = 3;

/** The three leading scorers, every competition, with their photos. */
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
      <ol className="ov-leaders">
        {leaders.map(({ player, goals }, index) => (
          <li key={player.id}>
            <Link href="/squad" className="ov-leader" data-lead={index === 0 || undefined}>
              <span className="ov-leader-rank">{index + 1}</span>
              <DuoPhoto player={player} sizes={index === 0 ? "72px" : "44px"} className="ov-leader-photo" />
              <bdi className="ov-leader-name">{player.name}</bdi>
              <span className="ov-leader-value">{goals}</span>
            </Link>
          </li>
        ))}
      </ol>
    </HomeCard>
  );
}
