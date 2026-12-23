"use client";

import Image from "next/image";
import Link from "next/link";
import type { SeasonMatch } from "@/domain/home";
import type { InPlayPhase } from "@/domain/live";
import type { TextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { personName } from "../insights/Person";
import { formatMinute } from "../match-room/format";
import { matchSides, type Side } from "../matches/sides";
import "./live-score.css";

/** Phases with a name of their own. In the others the minute says it. */
const PHASE_LABELS: Partial<Record<InPlayPhase, TextKey>> = {
  "half-time": "live.half-time",
  "extra-time": "live.extra-time",
  break: "live.break",
  penalties: "live.penalties",
  paused: "live.paused",
};

/** "67′", "Half-time", "Extra time · 104′", or "in play" when the feed gives no minute. */
export function LiveClock({ live }: { live: NonNullable<SeasonMatch["live"]> }) {
  const t = useT();
  const label = PHASE_LABELS[live.phase];
  const showsMinute = live.minute !== null && (!label || live.phase === "extra-time");
  return (
    <>
      {label && t(label)}
      {label && showsMinute && " · "}
      {showsMinute && <bdi dir="ltr">{formatMinute(live.minute ?? 0, null)}</bdi>}
      {!label && !showsMinute && t("matchday.inPlay")}
    </>
  );
}

function Team({ side }: { side: Side }) {
  return (
    <span className="lv-team">
      {side.logoUrl && <Image src={side.logoUrl} alt="" width={44} height={44} unoptimized />}
      <bdi>{side.name}</bdi>
    </span>
  );
}

/** The match being played: both sides, the score and the minute. Draws nothing when it is not live. */
export function LiveScore({ match, linked = false }: { match: SeasonMatch; linked?: boolean }) {
  const t = useT();
  const language = useLanguage();
  const { live } = match;
  if (!live) return null;
  const { left, right, score } = matchSides(match, language, { barca: t("common.barca"), tbd: t("common.tbd") });
  const goal = live.lastGoal;
  return (
    <section className="ov-card lv" aria-label={t("live.label")}>
      <p className="lv-top">
        <span className="lv-badge">
          <span aria-hidden="true" className="lv-dot" />
          {t("live.label")}
        </span>
        <b>
          <LiveClock live={live} />
        </b>
      </p>
      <div className="lv-teams">
        <Team side={left} />
        <span className="lv-score" aria-live="polite">
          {score}
        </span>
        <Team side={right} />
      </div>
      {goal && (
        <p className="lv-goal">
          {t("live.lastGoal", {
            player: personName(goal.player, language),
            minute: formatMinute(goal.minute, goal.addedMinute),
          })}
        </p>
      )}
      <p className="lv-note">{t("live.note")}</p>
      {linked && (
        <Link href={`/matches/${match.id}`} className="ov-btn">
          {t("match.room")}
        </Link>
      )}
    </section>
  );
}
