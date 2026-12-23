"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Picker } from "@/components/Picker";
import { DISPLAY_LOCALES, DISPLAY_TIME_ZONE } from "@/config/display";
import type { SeasonMatch } from "@/domain/home";
import type { TextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { SEASON_FILTERS } from "../home/season-filters";
import { getMatchOutcome, summariseSeason } from "../home/season-story";
import { MatchRow } from "./MatchRow";
import {
  defaultView,
  inView,
  MATCH_VIEWS,
  viewOf,
  type MatchView,
} from "./views";
import "./board.css";

const HASH_PREFIX = "#match-";

/** "2026-12": the same in every language, so a chosen month survives a language switch. */
const monthKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: DISPLAY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).format(date);

function groupByMonth(matches: SeasonMatch[]) {
  const groups: { key: string; date: Date; matches: SeasonMatch[] }[] = [];
  for (const match of matches) {
    const key = monthKey(match.kickoffAt);
    const last = groups.at(-1);
    if (last?.key === key) last.matches.push(match);
    else groups.push({ key, date: match.kickoffAt, matches: [match] });
  }
  return groups;
}

function onHashChange(changed: () => void) {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}

type MatchBoardProps = { matches: SeasonMatch[]; nextMatchId: string | null };

/** The season one month at a time, so no month is buried under the ones before it. */
export function MatchBoard({ matches, nextMatchId }: MatchBoardProps) {
  const t = useT();
  const language = useLanguage();
  const [filterId, setFilterId] = useState(SEASON_FILTERS[0]?.id ?? "all");
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedView, setPickedView] = useState<MatchView | null>(null);
  const months = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  // The league table links to one match (/matches#match-…): open its month and mark it.
  const hash = useSyncExternalStore(
    onHashChange,
    () => window.location.hash,
    () => "",
  );
  const targetId = hash.startsWith(HASH_PREFIX)
    ? hash.slice(HASH_PREFIX.length)
    : null;

  const filter =
    SEASON_FILTERS.find(({ id }) => id === filterId) ?? SEASON_FILTERS[0];
  const target = matches.find((match) => match.id === targetId);
  // Open on the half that holds a match linked from the table, else on Upcoming (Results once the season is over).
  const view = pickedView ?? (target ? viewOf(target) : defaultView(matches));
  const shown = inView(matches, view).filter(
    (match) => filter?.includes(match) ?? true,
  );
  const groups = groupByMonth(shown);
  const holding = (id: string | null) =>
    groups.find((group) => group.matches.some((match) => match.id === id));
  const month =
    groups.find((group) => group.key === picked) ??
    holding(targetId) ??
    holding(nextMatchId) ??
    (view === "upcoming" ? groups[0] : groups.at(-1));
  // Beside the month's name, so it counts that month only.
  const record = summariseSeason(month?.matches ?? []);
  const recordLine = t(record.goalsFor === 1 ? "season.recordOne" : "season.record", {
    wins: record.wins,
    draws: record.draws,
    losses: record.losses,
    goals: record.goalsFor,
  });
  const monthName = (date: Date, style: "short" | "long") =>
    new Intl.DateTimeFormat(DISPLAY_LOCALES[language], {
      timeZone: DISPLAY_TIME_ZONE,
      month: style,
      year: style === "long" ? "numeric" : undefined,
    }).format(date);

  // Bring the chosen month into view in its row, without moving the page.
  useEffect(() => {
    const row = months.current;
    const current = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !current) return;
    const rowBox = row.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    row.scrollLeft +=
      box.left + box.width / 2 - (rowBox.left + rowBox.width / 2);
  }, [month?.key, language]);

  // Next keeps a visited page alive: leaving it forgets the choices, so a later link from the
  // table is never hidden behind a month or filter picked earlier.
  useEffect(
    () => () => {
      setPicked(null);
      setPickedView(null);
      setFilterId(SEASON_FILTERS[0]?.id ?? "all");
    },
    [],
  );

  useEffect(() => {
    if (!targetId) return;
    // Only inside this grid: the table page Next keeps hidden has cards with the same ids.
    grid.current
      ?.querySelector(`[id="${CSS.escape(`match-${targetId}`)}"]`)
      ?.scrollIntoView({ block: "center" });
  }, [targetId]);

  return (
    <>
      <div className="mb-bar">
        <div role="group" aria-label={t("matches.view.label")} className="mb-tabs">
          {MATCH_VIEWS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === view}
              onClick={() => {
                setPickedView(id);
                setPicked(null);
              }}
            >
              {t(`matches.view.${id}` as TextKey)}
            </button>
          ))}
        </div>
        <Picker
          label={t("matches.filterLabel")}
          choices={SEASON_FILTERS.map(({ id }) => ({ id, label: t(`filter.${id}` as TextKey) }))}
          value={filterId}
          onChange={setFilterId}
        />
      </div>
      {!month ? (
        <p className="section-note">
          {t(
            matches.length === 0
              ? "matches.none"
              : view === "results"
                ? "matches.noResults"
                : "matches.noUpcoming",
          )}
        </p>
      ) : (
        <>
          <div ref={months} className="mb-months" data-no-swipe>
            {groups.map((group) => (
              <button
                key={group.key}
                type="button"
                aria-pressed={group.key === month.key}
                onClick={() => setPicked(group.key)}
              >
                {monthName(group.date, "short")}
              </button>
            ))}
          </div>
          <div className="mb-title">
            <h2>{monthName(month.date, "long")}</h2>
            {view === "results" && <p>{recordLine}</p>}
          </div>
          <div ref={grid}>
            {month.matches.map((match) => (
              <MatchRow
                key={match.id}
                match={match}
                isNext={match.id === nextMatchId}
                isTarget={match.id === targetId}
              />
            ))}
          </div>
        </>
      )}
      {view === "upcoming" &&
        shown.length > 0 &&
        shown.every((match) => getMatchOutcome(match) === null) &&
        matches.every((match) => viewOf(match) === "upcoming") && (
          <p className="section-note">{t("matches.allToCome")}</p>
        )}
    </>
  );
}
