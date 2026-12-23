"use client";

// The latest matches as mirrored columns: the chances Barça made above the line, the chances they
// gave away below it, in goals, with a gold mark at what was really scored. Tap a match or use the
// arrow keys; the numbers glide to that match. A sideways finger belongs to the page: it swipes on.

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import { useLanguage, useT } from "@/i18n/language";
import { formatScore } from "@/i18n/numbers";
import { displayTeam } from "../../home/format";
import type { CloseMatch } from "../brain/up-close";
import { Crest } from "../Face";
import { Competition, MatchDay, Score } from "../Localized";
import { Duel } from "./Duel";

const twoDecimals = (value: number) => value.toFixed(2);
const whole = (value: number) => String(Math.round(value));
const percent = (value: number) => `${Math.round(value)}%`;

export function UpCloseChart({ matches }: { matches: CloseMatch[] }) {
  const t = useT();
  const language = useLanguage();
  const rtl = language === "he";
  const [at, setAt] = useState(matches.length - 1);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const shown = matches[at] ?? matches[matches.length - 1];
  if (!shown) return null;

  // One scale for both halves: a goal is the same height above the line as below it.
  const up = Math.max(1, ...matches.flatMap((m) => [m.xgFor, m.goalsFor]));
  const down = Math.max(1, ...matches.flatMap((m) => [m.xgAgainst, m.goalsAgainst]));

  const describe = (match: CloseMatch) =>
    `${t("common.barca")} ${formatScore(language, match.goalsFor, match.goalsAgainst)} ${displayTeam(match.opponent.name, language)}`;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = {
      [rtl ? "ArrowLeft" : "ArrowRight"]: at + 1,
      [rtl ? "ArrowRight" : "ArrowLeft"]: at - 1,
      Home: 0,
      End: matches.length - 1,
    }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = Math.min(matches.length - 1, Math.max(0, step));
    setAt(next);
    buttons.current[next]?.focus();
  };

  return (
    <div className="iv-close">
      <div className="iv-close-chart">
        <ul className="iv-legend" aria-hidden="true">
          <li data-mark="barca">{t("insights.close.xgBarca")}</li>
          <li data-mark="opponent">{t("insights.close.xgOpponent")}</li>
          <li data-mark="goals">{t("player.goals")}</li>
        </ul>
        <div
          className="iv-cols"
          role="tablist"
          aria-label={t("season.choose")}
          style={{ "--up": up, "--down": down } as CSSProperties}
          onKeyDown={onKeyDown}
        >
          {matches.map((match, index) => (
            <button
              key={match.id}
              ref={(node) => {
                buttons.current[index] = node;
              }}
              id={`${base}-tab-${index}`}
              type="button"
              role="tab"
              className="iv-col"
              aria-selected={index === at}
              aria-controls={`${base}-panel`}
              aria-label={describe(match)}
              tabIndex={index === at ? 0 : -1}
              onClick={() => setAt(index)}
              style={{ "--i": index } as CSSProperties}
            >
              <span className="iv-col-up">
                <i style={{ height: `${(match.xgFor / up) * 100}%` }} />
                {match.goalsFor > 0 && <b style={{ bottom: `${(match.goalsFor / up) * 100}%` }} />}
              </span>
              <span className="iv-col-down">
                <i style={{ height: `${(match.xgAgainst / down) * 100}%` }} />
                {match.goalsAgainst > 0 && <b style={{ top: `${(match.goalsAgainst / down) * 100}%` }} />}
              </span>
              <span className="iv-col-foot">
                <Crest url={match.opponent.logoUrl} size={26} />
                <span>{formatScore(language, match.goalsFor, match.goalsAgainst)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${at}`} className="iv-close-match">
        <div className="iv-close-score">
          <Crest url={BARCA_CREST_URL} size={48} />
          <b>
            <Score goalsFor={shown.goalsFor} goalsAgainst={shown.goalsAgainst} />
          </b>
          <Crest url={shown.opponent.logoUrl} size={48} />
        </div>
        <p className="iv-close-meta">
          <bdi>{displayTeam(shown.opponent.name, language)}</bdi>
          {" · "}
          <Competition name={shown.competition} />
          {" · "}
          <MatchDay date={shown.kickoffAt} />
        </p>
        <ul className="iv-duels">
          <Duel label={t("bc.lm.xg")} ours={shown.xgFor} theirs={shown.xgAgainst} format={twoDecimals} />
          <Duel
            label={t("bc.lm.possession")}
            ours={shown.barca.possession}
            theirs={shown.opponentStats.possession}
            format={percent}
          />
          <Duel label={t("bc.lm.shots")} ours={shown.barca.shots} theirs={shown.opponentStats.shots} format={whole} />
          <Duel
            tall
            label={t("bc.lm.onTarget")}
            ours={shown.barca.shotsOnTarget}
            theirs={shown.opponentStats.shotsOnTarget}
            format={whole}
          />
          <Duel
            tall
            label={t("bc.lm.big")}
            ours={shown.barca.bigChances}
            theirs={shown.opponentStats.bigChances}
            format={whole}
          />
        </ul>
      </div>
    </div>
  );
}
