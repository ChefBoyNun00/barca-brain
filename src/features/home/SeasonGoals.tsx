"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { SEASON_PLAY_MS } from "@/config/display";
import type { SeasonMatch } from "@/domain/home";
import { T, useLanguage, useT } from "@/i18n/language";
import { Score, Team } from "../insights/Localized";
import { CountUp } from "../insights/brain/Motion";
import { matchSides } from "../matches/sides";
import { buildSeasonNumbers } from "../stats/season-stats";
import { formatMatchDate } from "./format";
import { currentWinRun, goalSteps, nearestStep, type GoalStep } from "./season-goals";
import { prefersReducedMotion } from "./season-selection";
import { describeMatch, getMatchOutcome } from "./season-story";
import "./season-goals.css";

/**
 * The season on the back of a shirt: Barça's goals as the number, and one bar per match, as tall as
 * the goals in it. It plays once when you reach it, then a finger, mouse or arrow key goes back to
 * any match. The finished picture is what the server draws, so nothing depends on the script.
 */
export function SeasonGoals({ matches }: { matches: SeasonMatch[] }) {
  const t = useT();
  const steps = useMemo(() => goalSteps(matches), [matches]);
  const last = steps.length - 1;
  /** The match being shown; -1 before the first, while the shirt waits to be played. */
  const [at, setAt] = useState(last);
  const [isPlaying, setIsPlaying] = useState(false);
  const band = useRef<HTMLElement>(null);

  // Below the screen at first: empty the shirt, and play the season when it comes into view.
  useEffect(() => {
    const element = band.current;
    if (!element || last < 1 || prefersReducedMotion() || !("IntersectionObserver" in window)) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setIsPlaying(true);
      },
      { rootMargin: "0px 0px -35% 0px" },
    );
    const frame = requestAnimationFrame(() => {
      setAt(-1);
      observer.observe(element);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      setAt(last);
    };
  }, [last]);

  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    let start: number | null = null;
    const step = (time: number) => {
      start ??= time;
      const progress = Math.min(1, (time - start) / SEASON_PLAY_MS);
      // Quick through the autumn, slower into the latest matches.
      setAt(Math.round((1 - (1 - progress) ** 2) * last));
      if (progress < 1) frame = requestAnimationFrame(step);
      else setIsPlaying(false);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, last]);

  const choose = useCallback((index: number) => {
    setIsPlaying(false);
    setAt(index);
  }, []);

  if (steps.length === 0) return null;
  const shown = steps[Math.max(at, 0)]!;
  const total = steps[last]!.total;

  return (
    <section ref={band} className="sg" aria-labelledby="season-goals" data-waiting={at < 0 || undefined}>
      <div className="ov-wrap sg-inner">
        <div className="sg-top">
          <h2 id="season-goals" className="sg-title">
            {t("stats.woven")}
          </h2>
          {last > 0 && (
            <button type="button" className="ov-btn sg-replay" onClick={() => (isPlaying ? choose(last) : replay())}>
              {isPlaying ? t("season.stop") : t("season.replay")}
            </button>
          )}
        </div>
        <p className="sg-count">
          <span className="sr-only">{total} </span>
          <span className="sg-number" aria-hidden="true">
            {at < 0 ? 0 : shown.total}
          </span>
          <span className="sg-label">{t("hero.goals")}</span>
        </p>
        <Bars matches={matches} steps={steps} at={at} onChoose={choose} />
        <ShownMatch step={shown} />
        <Facts matches={matches} steps={steps} />
      </div>
    </section>
  );

  function replay() {
    if (prefersReducedMotion()) return choose(last);
    setAt(0);
    setIsPlaying(true);
  }
}

type BarsProps = { matches: SeasonMatch[]; steps: GoalStep[]; at: number; onChoose: (index: number) => void };

function Bars({ matches, steps, at, onChoose }: BarsProps) {
  const t = useT();
  const language = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const most = Math.max(1, ...steps.map(({ goals }) => goals));
  const reached = at < 0 ? -1 : steps[at]!.position;
  const shown = steps[Math.max(at, 0)]!;

  const chooseUnder = (event: PointerEvent<HTMLDivElement>) => {
    // A mouse only drags with its button down; a finger is always down.
    if (event.type === "pointermove" && event.buttons === 0) return;
    const bounds = box.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0) return;
    const across = (event.clientX - bounds.left) / bounds.width;
    const along = getComputedStyle(event.currentTarget).direction === "rtl" ? 1 - across : across;
    onChoose(nearestStep(steps, along * matches.length - 0.5));
  };

  return (
    // data-no-swipe: a sideways finger here picks a match, it does not change page.
    <div ref={box} className="sg-bars" data-no-swipe onPointerDown={chooseUnder} onPointerMove={chooseUnder}>
      {matches.map((match, position) => {
        const outcome = getMatchOutcome(match);
        return (
          <span
            key={match.id}
            className="sg-bar"
            data-outcome={outcome ?? "none"}
            data-on={(outcome !== null && position <= reached) || undefined}
            data-shown={(at >= 0 && position === reached) || undefined}
            style={{ "--h": outcome ? Math.max(match.goalsFor ?? 0, 0.25) / most : 0 } as CSSProperties}
          />
        );
      })}
      <input
        type="range"
        className="sg-range"
        min={0}
        max={steps.length - 1}
        value={Math.max(at, 0)}
        aria-label={t("season.choose")}
        aria-valuetext={describeMatch(shown.match, language)}
        onChange={(event) => onChoose(Number(event.target.value))}
      />
    </div>
  );
}

/** "Barça 3–0 Real Sociedad · 19 Dec": the match the bars have reached. It opens that match. */
function ShownMatch({ step: { match } }: { step: GoalStep }) {
  const t = useT();
  const language = useLanguage();
  const { left, right, opponent, score } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });
  return (
    <Link href={`/matches/${match.id}`} className="sg-match" aria-label={describeMatch(match, language)}>
      {opponent.logoUrl ? (
        <Image src={opponent.logoUrl} alt="" width={36} height={36} unoptimized />
      ) : (
        <span className="ov-crest-blank" />
      )}
      <span className="sg-teams">
        <bdi>{left.name}</bdi> <b>{score}</b> <bdi>{right.name}</bdi>
      </span>
      <span className="sg-date">{formatMatchDate(match.kickoffAt, language)}</span>
    </Link>
  );
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <li className="sg-fact">
      <span className="sg-fact-figure">{children}</span>
      <span className="sg-fact-label">{label}</span>
    </li>
  );
}

/** What the row of season figures above does not say. A run under two matches is not a run. */
function Facts({ matches, steps }: { matches: SeasonMatch[]; steps: GoalStep[] }) {
  const numbers = buildSeasonNumbers(matches);
  const winRun = currentWinRun(steps);
  const { biggestWin, firstHalfGoals, secondHalfGoals } = numbers;
  return (
    <ul className="sg-facts">
      {winRun >= 2 ? (
        <Fact label={<T k="stage.num.winRun" />}>
          <CountUp text={String(winRun)} />
        </Fact>
      ) : (
        numbers.currentUnbeaten >= 2 && (
          <Fact label={<T k="stage.num.unbeaten" />}>
            <CountUp text={String(numbers.currentUnbeaten)} />
          </Fact>
        )
      )}
      <Fact label={<T k="stats.cleanSheets" />}>
        <CountUp text={String(numbers.cleanSheets)} />
      </Fact>
      {biggestWin?.opponent && (
        <Fact
          label={
            <>
              <T k="stats.biggestWin" /> · <Team name={biggestWin.opponent.name} />
            </>
          }
        >
          <Score goalsFor={biggestWin.goalsFor ?? 0} goalsAgainst={biggestWin.goalsAgainst ?? 0} />
        </Fact>
      )}
      {firstHalfGoals + secondHalfGoals > 0 && (
        <li className="sg-fact sg-halves">
          <span className="sg-half" style={{ flexGrow: firstHalfGoals } as CSSProperties}>
            <span className="sg-fact-figure">
              <CountUp text={String(firstHalfGoals)} />
            </span>
            <span className="sg-fact-label">
              <T k="stats.firstHalf" />
            </span>
          </span>
          <span className="sg-half" data-second style={{ flexGrow: secondHalfGoals } as CSSProperties}>
            <span className="sg-fact-figure">
              <CountUp text={String(secondHalfGoals)} />
            </span>
            <span className="sg-fact-label">
              <T k="stats.secondHalf" />
            </span>
          </span>
        </li>
      )}
    </ul>
  );
}
