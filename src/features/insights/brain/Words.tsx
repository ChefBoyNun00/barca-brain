"use client";

// The brain's words that depend on the visitor's language: a key's sentence with the club and
// player names in that language, a rank, a measure's name and value. The page renders on the
// server; these switch on the client.

import { DISPLAY_LOCALES, DISPLAY_TIME_ZONE } from "@/config/display";
import { BRAIN_FORM_MATCHES } from "@/config/insights";
import { DICTIONARY, type TextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { displayTeam } from "../../home/format";
import { personName } from "../Person";
import type { MatchKey } from "./keys";
import type { MetricKey, MetricFormat, Rank } from "./ranks";

/** One key to the game, as a sentence. */
export function KeySentence({ matchKey, opponent }: { matchKey: MatchKey; opponent: string }) {
  const t = useT();
  const language = useLanguage();
  const vars: Record<string, string | number> = { ...matchKey.vars, opponent: displayTeam(opponent, language) };
  if (typeof matchKey.vars.player === "string") vars.player = personName(matchKey.vars.player, language);
  // "1 point", not "1 points": a sentence with a singular form has its own "…One" key.
  const one = `brain.key.${matchKey.id}One`;
  const key = (matchKey.vars.points === 1 && one in DICTIONARY.en ? one : `brain.key.${matchKey.id}`) as TextKey;
  return <>{t(key, vars)}</>;
}

/** "3rd of 20", or "Joint 3rd of 20". */
export function RankText({ rank }: { rank: Pick<Rank, "rank" | "of" | "joint"> }) {
  const t = useT();
  return <>{t(rank.joint ? "brain.rank.joint" : "brain.rank", { rank: rank.rank, of: rank.of })}</>;
}

export function MetricName({ metric }: { metric: MetricKey }) {
  const t = useT();
  return <>{t(`brain.metric.${metric}` as TextKey, { count: BRAIN_FORM_MATCHES })}</>;
}

/** The number behind a rank, as fans read it: goals a match, a share, points a match. */
function formatMetric(value: number, format: MetricFormat): string {
  if (format === "share") return String(Math.round(value * 100));
  return value.toFixed(1);
}

const metricValueKey = (format: MetricFormat): TextKey =>
  format === "share" ? "brain.value.share" : format === "ppg" ? "brain.value.ppg" : "brain.value.perMatch";

export function MetricValue({ value, format }: { value: number; format: MetricFormat }) {
  const t = useT();
  const text = t(metricValueKey(format), { value: formatMetric(value, format) });
  // A bare percentage in a Hebrew line needs its own direction, or it reads %33.
  return format === "share" ? <bdi dir="ltr">{text}</bdi> : <>{text}</>;
}

/** A sentence from the dictionary whose {opponent} is a club, in the visitor's language. */
export function WithTeam({ k, opponent, vars = {} }: { k: TextKey; opponent: string; vars?: Record<string, string | number> }) {
  const t = useT();
  return <>{t(k, { ...vars, opponent: displayTeam(opponent, useLanguage()) })}</>;
}

/** A date as "13 December", in the given language. */
function longDate(date: Date, language: "en" | "he"): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALES[language], {
    day: "numeric",
    month: "long",
    timeZone: DISPLAY_TIME_ZONE,
  }).format(date);
}

/** A sentence from the dictionary with two dates, {from} and {to}, in the visitor's language. */
export function WithDates({ k, from, to }: { k: TextKey; from: Date; to: Date }) {
  const t = useT();
  const language = useLanguage();
  return <>{t(k, { from: longDate(from, language), to: longDate(to, language) })}</>;
}

/** Who leads the league on a measure, and with what: "Leading: Real Madrid, 0.8 per match". */
export function LeaderText({ team, others, value, format }: { team: string; others: number; value: number; format: MetricFormat }) {
  const t = useT();
  const language = useLanguage();
  const name = displayTeam(team, language) + (others > 0 ? ` +${others}` : "");
  return <>{t("insights.rank.lead", { team: name, value: t(metricValueKey(format), { value: formatMetric(value, format) }) })}</>;
}
