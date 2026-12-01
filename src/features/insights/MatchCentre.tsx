"use client";

// The Insights page's interactive pieces, in the style of a match centre: everything is on the
// page, and the controls change what a panel shows in place. No pop-ups.
//   - CompareRows: Barça's number | what it is | the other side's number, the better one in a pill.
//   - ShotExplorer: a shot map you can tap; the chosen shot's details sit beside it.
//   - ShapeExplorer: faces on the pitch; tap one to see his role and passing partners.
//   - Focus: one chosen player, shared by the pitch, the leaderboards and the profile panel.

import { createContext, useContext, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { Shot } from "@/domain/match-stats";
import { ChoiceChips } from "@/components/ChoiceChips";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { Face } from "./Face";
import { Pitch } from "./pitch";

/* ---------- The chosen player ---------- */

const FocusContext = createContext<{ focus: string | null; setFocus: (name: string) => void }>({
  focus: null,
  setFocus: () => {},
});

export function FocusProvider({ initial, children }: { initial: string | null; children: ReactNode }) {
  const [focus, setFocus] = useState<string | null>(initial);
  const value = useMemo(() => ({ focus, setFocus }), [focus]);
  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}

const FOCUS_PANEL_ID = "player-focus";

/** Brings the profile panel into view when it is off screen (on a phone it sits below the lists). */
function revealFocusPanel() {
  const panel = document.getElementById(FOCUS_PANEL_ID);
  if (!panel) return;
  const box = panel.getBoundingClientRect();
  if (box.top < 0 || box.top > window.innerHeight * 0.6) panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** A leaderboard row that, when tapped, shows that player in the profile panel. */
export function FocusRow({ name, className, children }: { name: string; className?: string; children: ReactNode }) {
  const { focus, setFocus } = useContext(FocusContext);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={focus === name}
      onClick={() => {
        setFocus(name);
        revealFocusPanel();
      }}
    >
      {children}
    </button>
  );
}

/** The chosen player's full profile. Every profile is rendered on the server; this shows one. */
export function FocusPanel({ profiles, fallback }: { profiles: { name: string; node: ReactNode }[]; fallback: string }) {
  const { focus } = useContext(FocusContext);
  const shown = profiles.find((profile) => profile.name === focus) ?? profiles.find((profile) => profile.name === fallback);
  return (
    <div id={FOCUS_PANEL_ID} className="mc-focus" aria-live="polite">
      {shown?.node}
    </div>
  );
}

/* ---------- Comparison rows ---------- */

export type CompareRow = {
  key: TextKey;
  /** One plain line saying what the figure means, listed under the panel. */
  hint?: TextKey;
  us: number | null;
  them: number | null;
  places: number;
  suffix?: string;
  lowerIsBetter?: boolean;
  /** Two shares of one whole (possession): drawn as one split bar. */
  split?: boolean;
};

export type CompareSet = { id: string; label: TextKey; rows: CompareRow[] };

function show(value: number, places: number, suffix = "") {
  return `${value.toFixed(places)}${suffix}`;
}

export function CompareRows({
  sets,
  us,
  them,
  same = false,
}: {
  sets: CompareSet[];
  us: ReactNode;
  them: ReactNode;
  /** Both sides are Barça (first half against second): one colour, not team against opponent. */
  same?: boolean;
}) {
  const t = useT();
  const [active, setActive] = useState(sets[0]?.id ?? "");
  const set = sets.find((candidate) => candidate.id === active) ?? sets[0];
  if (!set) return null;
  const rows = set.rows.filter((row): row is CompareRow & { us: number; them: number } => row.us !== null && row.them !== null);
  const hints = set.rows.filter((row) => row.hint);
  return (
    <div className="mc-compare" data-same={same ? "" : undefined}>
      <div className="mc-compare-sides">
        <span className="mc-side" data-side="us">
          {us}
        </span>
        {sets.length > 1 && (
          <ChoiceChips
            label={t("mc.compare.period")}
            choices={sets.map((candidate) => ({ id: candidate.id, label: t(candidate.label) }))}
            value={set.id}
            onChange={setActive}
          />
        )}
        <span className="mc-side" data-side="them">
          {them}
        </span>
      </div>
      <ul className="mc-rows">
        {rows.map((row) => {
          const usRounded = Number(row.us.toFixed(row.places));
          const themRounded = Number(row.them.toFixed(row.places));
          const better =
            usRounded === themRounded ? "even" : (usRounded > themRounded) !== Boolean(row.lowerIsBetter) ? "us" : "them";
          if (row.split) {
            const total = Math.max(row.us + row.them, 0.0001);
            return (
              <li key={row.key} className="mc-row mc-row-split">
                <span className="mc-row-label">{t(row.key)}</span>
                <span className="mc-split" dir="ltr">
                  <span data-side="us" style={{ flexGrow: row.us / total } as CSSProperties}>
                    {show(row.us, row.places, row.suffix)}
                  </span>
                  <span data-side="them" style={{ flexGrow: row.them / total } as CSSProperties}>
                    {show(row.them, row.places, row.suffix)}
                  </span>
                </span>
              </li>
            );
          }
          return (
            <li key={row.key} className="mc-row">
              <span className="mc-value" data-side="us" data-better={better === "us" ? "" : undefined}>
                {show(row.us, row.places, row.suffix)}
              </span>
              <span className="mc-row-label">{t(row.key)}</span>
              <span className="mc-value" data-side="them" data-better={better === "them" ? "" : undefined}>
                {show(row.them, row.places, row.suffix)}
              </span>
            </li>
          );
        })}
      </ul>
      {hints.length > 0 && (
        <details className="mc-glossary">
          <summary>{t("mc.glossary")}</summary>
          <dl>
            {hints.map((row) => (
              <div key={row.key}>
                <dt>{t(row.key)}</dt>
                <dd>{row.hint ? t(row.hint) : null}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}

/* ---------- Shot map ---------- */

const W = 68;
const L = 105;

const BODY_KEY: Record<Shot["body"], TextKey> = {
  left: "mc.body.left",
  right: "mc.body.right",
  head: "mc.body.head",
  other: "mc.body.other",
};

function ShotPanel({ shots, side }: { shots: Shot[]; side: "for" | "against" }) {
  const t = useT();
  // The best chance first: the default pick, and drawn last so it sits on top.
  const sorted = useMemo(() => [...shots].sort((a, b) => a.xg - b.xg), [shots]);
  const [picked, setPicked] = useState<number>(sorted.length - 1);
  const shot = sorted[picked] ?? sorted.at(-1);
  const goals = shots.filter((one) => one.result === "goal").length;
  const xg = shots.reduce((sum, one) => sum + one.xg, 0);
  return (
    <div className="mc-shots-body">
      <div className="mc-shots-pitch" dir="ltr">
        <Pitch half label={t(side === "for" ? "tac.shots.forTitle" : "tac.shots.againstTitle")} className="ins-pitch-shots">
          <g data-side={side}>
            {sorted.map((one, index) => (
              <circle
                key={index}
                cx={one.at.across * W}
                cy={(1 - one.at.along) * L}
                r={0.4 + Math.sqrt(one.xg) * 1.9}
                className="shot"
                data-result={one.result}
                data-picked={index === picked ? "" : undefined}
                tabIndex={0}
                role="button"
                aria-label={`${one.player} ${one.minute}′, xG ${one.xg.toFixed(2)}, ${t(`mc.result.${one.result}`)}`}
                onClick={() => setPicked(index)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setPicked(index);
                  }
                }}
              />
            ))}
          </g>
        </Pitch>
      </div>
      <div className="mc-shots-side">
        <dl className="mc-mini-stats">
          <div>
            <dt>{t("mc.shots.count")}</dt>
            <dd>{shots.length}</dd>
          </div>
          <div>
            <dt>{t("mc.shots.goals")}</dt>
            <dd>{goals}</dd>
          </div>
          <div>
            <dt>xG</dt>
            <dd>{xg.toFixed(1)}</dd>
          </div>
        </dl>
        {shot && (
          <div className="mc-shot-detail" aria-live="polite">
            <p className="mc-shot-player">
              <bdi>{shot.player}</bdi> <span className="mc-shot-minute">{shot.minute}′</span>
            </p>
            <p className="mc-shot-result" data-result={shot.result}>
              {t(`mc.result.${shot.result}`)}
            </p>
            <dl className="mc-shot-facts">
              <div>
                <dt>xG</dt>
                <dd>{shot.xg.toFixed(2)}</dd>
              </div>
              <div>
                <dt>{t("mc.shots.how")}</dt>
                <dd>{t(`mc.situation.${shot.situation}`)}</dd>
              </div>
              <div>
                <dt>{t("mc.shots.with")}</dt>
                <dd>{t(BODY_KEY[shot.body])}</dd>
              </div>
            </dl>
          </div>
        )}
        <p className="mc-hint">{t("mc.shots.tap")}</p>
      </div>
    </div>
  );
}

export type ShotSet = { id: string; label: TextKey; shotsFor: Shot[]; shotsAgainst: Shot[] };

export function ShotExplorer({ sets }: { sets: ShotSet[] }) {
  const t = useT();
  const [side, setSide] = useState<"for" | "against">("for");
  const [period, setPeriod] = useState(sets[0]?.id ?? "");
  const set = sets.find((candidate) => candidate.id === period) ?? sets[0];
  if (!set) return null;
  return (
    <div className="mc-shots">
      <div className="mc-shot-controls">
        <ChoiceChips
          label={t("mc.shots.which")}
          choices={[
            { id: "for", label: t("mc.shots.taken") },
            { id: "against", label: t("mc.shots.faced") },
          ]}
          value={side}
          onChange={setSide}
        />
        {sets.length > 1 && (
          <ChoiceChips
            label={t("mc.compare.period")}
            choices={sets.map((candidate) => ({ id: candidate.id, label: t(candidate.label) }))}
            value={set.id}
            onChange={setPeriod}
          />
        )}
      </div>
      {/* A new map for each choice, so the picked shot starts again at that map's best chance. */}
      <ShotPanel key={`${side}-${set.id}`} shots={side === "for" ? set.shotsFor : set.shotsAgainst} side={side} />
    </div>
  );
}

/* ---------- Shape with faces ---------- */

export type ShapeFace = {
  name: string;
  short: string;
  /** Percent of the pitch box, to lay the face over the SVG. */
  left: number;
  top: number;
  photo: string | null;
  position: TextKey | null;
  shift: TextKey | null;
};

export function ShapeExplorer({
  pitch,
  faces,
  links,
  profiles,
}: {
  /** The pitch drawing, with passing lines, from the server. */
  pitch: ReactNode;
  faces: ShapeFace[];
  links: { a: string; b: string; perMatch: number }[];
  /** Players with a full profile on the Players tab. */
  profiles: string[];
}) {
  const t = useT();
  const { focus, setFocus } = useContext(FocusContext);
  const chosen = faces.find((face) => face.name === focus) ?? null;
  const partners = chosen
    ? links
        .filter((link) => link.a === chosen.name || link.b === chosen.name)
        .map((link) => ({ name: link.a === chosen.name ? link.b : link.a, perMatch: link.perMatch }))
        .slice(0, 4)
    : [];
  const photoOf = (name: string) => faces.find((face) => face.name === name)?.photo ?? null;
  return (
    <div className="mc-shape">
      <div className="ins-shape-faces" dir="ltr" data-chosen={chosen ? "" : undefined}>
        {pitch}
        {faces.map((face) => (
          <div key={face.name} className="ins-pitch-face" style={{ left: `${face.left}%`, top: `${face.top}%` }}>
            <button
              type="button"
              className="ins-pitch-face-button"
              aria-pressed={focus === face.name}
              aria-label={face.name}
              onClick={() => setFocus(face.name)}
            >
              <Face name={face.name} photo={face.photo} size={40} />
              <span className="ins-pitch-face-name">{face.short}</span>
            </button>
          </div>
        ))}
      </div>
      <div className="mc-shape-detail" aria-live="polite">
        {chosen ? (
          <>
            <div className="mc-person">
              <Face name={chosen.name} photo={chosen.photo} size={56} />
              <div>
                <p className="mc-person-name">{chosen.name}</p>
                {chosen.position && <p className="mc-person-meta">{t(chosen.position)}</p>}
              </div>
            </div>
            <p className="mc-shape-role">{chosen.shift ? t(chosen.shift) : t("mc.shape.noShift")}</p>
            {partners.length > 0 && (
              <>
                <h4 className="mc-subhead">{t("mc.shape.partners")}</h4>
                <ul className="mc-list">
                  {partners.map((partner) => (
                    <li key={partner.name}>
                      <button type="button" className="mc-list-row" onClick={() => setFocus(partner.name)}>
                        <Face name={partner.name} photo={photoOf(partner.name)} size={28} />
                        <span className="mc-list-name">{partner.name}</span>
                        <span className="mc-pill">{partner.perMatch}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mc-hint">{t("mc.shape.perMatch")}</p>
              </>
            )}
            {profiles.includes(chosen.name) && (
              <a className="mc-link" href="#players">
                {t("mc.shape.profile")}
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M6 3 L11 8 L6 13" />
                </svg>
              </a>
            )}
          </>
        ) : (
          <p className="mc-hint">{t("tac.shape.tapHint")}</p>
        )}
      </div>
    </div>
  );
}

/* ---------- Panels that fold on phones ---------- */

/**
 * On a phone, a secondary panel shows only its title until tapped, so the tab stays short; on
 * wider screens the CSS ignores the fold and the button is hidden, so nothing jumps on load.
 */
export function FoldingPanel({ head, children, className }: { head: ReactNode; children: ReactNode; className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <section className={`mc-panel mc-fold ${className ?? ""}`} data-open={open ? "" : undefined}>
      <div className="mc-fold-head">
        {head}
        <button type="button" className="mc-fold-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          <span className="sr-only">{t(open ? "mc.fold.close" : "mc.fold.open")}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 6 L8 10 L12 6" />
          </svg>
        </button>
      </div>
      <div className="mc-fold-body">{children}</div>
    </section>
  );
}
