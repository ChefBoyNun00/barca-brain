"use client";

import { useState, type ReactNode } from "react";
import { ChoiceChips } from "@/components/ChoiceChips";
import { useT } from "@/i18n/language";
import { PLAYER_GROUPS, type PlayerGroup } from "./player-groups";

type Filter = "all" | PlayerGroup;

/**
 * Filter chips above the player cards. The cards are rendered on the server with a data-group;
 * this only sets which group shows (the CSS hides the rest), so filtering never reloads anything.
 * Only the groups that have players are offered.
 */
export function PlayerFilter({ groups, children }: { groups: PlayerGroup[]; children: ReactNode }) {
  const t = useT();
  const [filter, setFilter] = useState<Filter>("all");
  const choices = (["all", ...PLAYER_GROUPS.filter((group) => groups.includes(group))] as Filter[]).map((id) => ({
    id,
    label: t(`tac.group.${id}`),
  }));
  return (
    <div className="ins-player-filter" data-filter={filter}>
      <ChoiceChips label={t("tac.group.label")} choices={choices} value={filter} onChange={setFilter} />
      {children}
    </div>
  );
}
