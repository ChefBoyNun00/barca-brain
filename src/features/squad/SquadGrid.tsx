"use client";

import Link from "next/link";
import { useState } from "react";
import { Picker } from "@/components/Picker";
import type { PlayerPosition, SquadPlayer } from "@/domain/home";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { getJersey } from "./jersey-data";
import { isLaMasia } from "./la-masia";
import { ShirtBack } from "./ShirtBack";
import { getAge, getPlayerTotals, sortSquad, splitName, type SquadSort } from "./squad-stats";
import "./squad.css";

type PositionFilter = "all" | "masia" | PlayerPosition;

const POSITIONS: { id: PlayerPosition; label: TextKey }[] = [
  { id: "GK", label: "squad.keepers" },
  { id: "DF", label: "squad.defenders" },
  { id: "MF", label: "squad.midfield" },
  { id: "FW", label: "squad.forwards" },
];

const POSITION_CHOICES: { id: PositionFilter; label: TextKey }[] = [
  { id: "all", label: "squad.everyone" },
  ...POSITIONS,
  { id: "masia", label: "squad.masia" },
];

const SORT_CHOICES: { id: SquadSort; label: TextKey }[] = [
  { id: "number", label: "sort.number" },
  { id: "goals", label: "sort.goals" },
  { id: "youngest", label: "sort.youngest" },
  { id: "name", label: "sort.name" },
];

type Group = { label: TextKey | null; players: SquadPlayer[] };

/** The whole squad reads by position, like a team sheet. Any other question gets one plain list. */
function groupSquad(squad: SquadPlayer[], filter: PositionFilter, sort: SquadSort): Group[] {
  const ordered = sortSquad(squad, sort);
  if (filter === "masia") return [{ label: null, players: ordered.filter(isLaMasia) }];
  if (filter !== "all") return [{ label: null, players: ordered.filter(({ position }) => position === filter) }];
  if (sort !== "number") return [{ label: null, players: ordered }];
  return [
    ...POSITIONS.map(({ id, label }) => ({ label, players: ordered.filter(({ position }) => position === id) })),
    { label: null, players: ordered.filter(({ position }) => position === null) },
  ];
}

function PlayerTile({ player, sort, now }: { player: SquadPlayer; sort: SquadSort; now: Date }) {
  const t = useT();
  const jersey = getJersey(player);
  const { given, family } = splitName(player.name);
  const masia = isLaMasia(player);
  const age = getAge(player.birthDate, now);
  const position = t(player.position ? `position.${player.position}` : "position.none");
  const numberPart = jersey.number === null ? "" : t("squad.numberPart", { n: jersey.number });
  const masiaPart = masia ? `, ${t("squad.masiaGrad")}` : "";
  // The figure the list is sorted by, so the order explains itself.
  const figure =
    sort === "goals"
      ? `${getPlayerTotals(player).goals} ${t("player.goals")}`
      : sort === "youngest" && age !== null
        ? t("player.age", { n: age })
        : null;
  return (
    <Link
      href={`/squad/${player.id}`}
      className="sq-tile"
      aria-label={`${player.name}${numberPart}. ${position}${masiaPart}. ${figure ? `${figure}. ` : ""}${t("squad.openStats")}`}
    >
      <span className="sq-cloth">
        <ShirtBack jersey={jersey} keeper={player.position === "GK"} className="sq-shirt" />
        {masia && (
          <span aria-hidden="true" className="sq-masia" title={t("squad.masiaGrad")}>
            M
          </span>
        )}
      </span>
      <bdi className="sq-name">
        {given && <span>{given}</span>}
        <b>{family}</b>
      </bdi>
      {figure && <span className="sq-figure">{figure}</span>}
    </Link>
  );
}

/** The squad as the backs of their shirts. A tile opens the player's own page. */
export function SquadGrid({ squad, now }: { squad: SquadPlayer[]; now: Date }) {
  const t = useT();
  const [position, setPosition] = useState<PositionFilter>("all");
  const [sort, setSort] = useState<SquadSort>("number");

  if (squad.length === 0) {
    return (
      <section id="squad" className="ov-card">
        <p className="section-note">{t("squad.empty")}</p>
      </section>
    );
  }

  const groups = groupSquad(squad, position, sort).filter(({ players }) => players.length > 0);

  return (
    // The page header above carries the title, so the card only has a name for screen readers.
    <section id="squad" aria-label={t("squad.title")} className="ov-card sq">
      <div className="sq-bar">
        <Picker
          label={t("squad.filterLabel")}
          choices={POSITION_CHOICES.map(({ id, label }) => ({ id, label: t(label) }))}
          value={position}
          onChange={setPosition}
        />
        <Picker
          label={t("squad.sortLabel")}
          choices={SORT_CHOICES.map(({ id, label }) => ({ id, label: t(label) }))}
          value={sort}
          onChange={setSort}
        />
      </div>
      {groups.length === 0 && <p className="section-note">{t("squad.noneInGroup")}</p>}
      {groups.map(({ label, players }) => (
        <section key={label ?? "rest"} className="sq-group">
          {label && <h2 className="ov-title">{t(label)}</h2>}
          <ul className="sq-grid">
            {players.map((player) => (
              <li key={player.id}>
                <PlayerTile player={player} sort={sort} now={now} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
