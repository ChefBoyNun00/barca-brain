"use client";

// The Insights page as one screen: a row of scenes you swipe through, each with an old photo of the club
// far behind it, and a strip underneath that names them all. The swipe is the browser's own scrolling
// (CSS scroll snap), so it follows the finger exactly; this only reads how far it has gone, moves the
// photos with it, and tells each scene when it has arrived so it can play its opening.
// With no script it is still a row of scenes that scrolls sideways.

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Icon } from "@/components/Icon";
import type { Moment } from "@/config/moments";
import type { TextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { splitYear } from "../../home/ClubMoments";
import { SceneContext } from "./stage-context";

export type DeckScene = {
  id: string;
  label: TextKey;
  /** The scene's one number, shown on its frame of the film strip. */
  figure: string | null;
  /** The photos it can stand in front of: usually one. */
  moments: readonly Moment[];
  /** The one shown first. */
  firstMoment?: number;
  node: ReactNode;
};

/** A scene counts as arriving once this share of it is in view. */
const ARRIVES_AT = 0.35;
/** How long a jump from the film strip cross-fades, in milliseconds (deck.css). */
const JUMP_MS = 700;

const never = () => () => {};
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (value: number) => Math.min(1, Math.max(-1, value));

export function Deck({ title, scenes }: { title: TextKey; scenes: DeckScene[] }) {
  const t = useT();
  const language = useLanguage();
  const live = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState<readonly boolean[]>(() => scenes.map((_, i) => i === 0));
  const [picked, setPicked] = useState<Record<string, number>>(() =>
    Object.fromEntries(scenes.map((scene) => [scene.id, scene.firstMoment ?? 0])),
  );
  /** The words step aside and the photo is all there is. */
  const [album, setAlbum] = useState(false);
  const deck = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLOListElement>(null);
  const at = useRef(0);

  /** Puts every photo where the finger has brought it. Returns how many scenes along the row is. */
  const placePhotos = useCallback(() => {
    const box = scroller.current;
    if (!box?.clientWidth) return null;
    // Right-to-left rows count their scroll in negative numbers.
    const along = Math.abs(box.scrollLeft) / box.clientWidth;
    deck.current?.querySelectorAll<HTMLElement>("[data-photo]").forEach((photo) => {
      photo.style.setProperty("--d", clamp(Number(photo.dataset.photo) - along).toFixed(4));
    });
    return along;
  }, []);

  /** Passes the swipe on: to the photos, and to the scenes. */
  const sync = useCallback(() => {
    const along = placePhotos();
    if (along === null) return;
    at.current = Math.min(scenes.length - 1, Math.round(along));
    setCurrent(at.current);
    setSeen((before) => {
      const next = before.map((was, i) => {
        const inView = 1 - Math.abs(i - along);
        return inView >= ARRIVES_AT || (was && inView > 0.01);
      });
      return next.some((value, i) => value !== before[i]) ? next : before;
    });
  }, [placePhotos, scenes.length]);

  // Halfway through a swipe the next scene becomes the current one and React sets the photos to whole
  // steps; this puts them back under the finger before anything is drawn.
  useLayoutEffect(() => {
    placePhotos();
  }, [current, placePhotos]);

  const go = useCallback((index: number, how?: "instant") => {
    const box = scroller.current;
    const scene = box?.children[index];
    if (!box || !scene) return;
    // The next scene slides in; a further one is cut to, so nothing in between flashes past.
    const instant = how === "instant" || Math.abs(index - at.current) > 1 || reducedMotion();
    // Known at once, so whatever asks next (a resize, a change of language) does not go back to the old one.
    if (instant) at.current = index;
    if (instant && how !== "instant" && deck.current) {
      const frame = deck.current;
      frame.dataset.jump = "";
      window.setTimeout(() => delete frame.dataset.jump, JUMP_MS);
    }
    // To a place, not by a distance: a scroll by a distance stops at the first scene it meets (scroll-snap-stop).
    box.scrollTo({
      left: box.scrollLeft + scene.getBoundingClientRect().left - box.getBoundingClientRect().left,
      behavior: instant ? "instant" : "smooth",
    });
  }, []);

  // A link to one scene (…/insights#title), and coming back from a player's page.
  useEffect(() => {
    const index = scenes.findIndex((scene) => `#${scene.id}` === window.location.hash);
    if (index > 0) go(index, "instant");
  }, [go, scenes]);

  // The writing direction or the window changed: stay on the same scene.
  useEffect(() => {
    const stay = () => {
      go(at.current, "instant");
      sync();
    };
    stay();
    window.addEventListener("resize", stay);
    return () => window.removeEventListener("resize", stay);
  }, [language, go, sync]);

  // The address remembers the scene, without adding a step to the back button.
  const touched = useRef(false);
  useEffect(() => {
    if (current > 0) touched.current = true;
    const scene = scenes[current];
    if (touched.current && scene) window.history.replaceState(window.history.state, "", `#${scene.id}`);
  }, [current, scenes]);

  // Keep the current frame of the film strip in view, moving only the strip.
  useEffect(() => {
    const box = film.current;
    const frame = box?.children[current];
    if (!box || !frame) return;
    const middle = (el: Element) => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
    box.scrollBy({ left: middle(frame) - middle(box), behavior: reducedMotion() ? "instant" : "smooth" });
  }, [current, language]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") return setAlbum(false);
      const forward = language === "he" ? "ArrowLeft" : "ArrowRight";
      const back = language === "he" ? "ArrowRight" : "ArrowLeft";
      if (event.key !== forward && event.key !== back) return;
      // Arrows inside a chart, a set of tabs or a text field are for that.
      if ((event.target as HTMLElement).closest?.("[role='tablist'], input, textarea, select")) return;
      const next = at.current + (event.key === forward ? 1 : -1);
      if (next < 0 || next >= scenes.length) return;
      event.preventDefault();
      go(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, language, scenes.length]);

  const momentOf = (scene: DeckScene) => scene.moments[picked[scene.id] ?? 0] ?? scene.moments[0];
  const scene = scenes[current];
  const moment = scene && momentOf(scene);
  const caption = moment ? splitYear(language === "he" ? moment.labelHe : moment.label) : null;
  const before = scenes[current - 1];
  const after = scenes[current + 1];

  return (
    <div ref={deck} className="iv-deck" data-live={live ? "" : undefined} data-album={album ? "" : undefined}>
      <h1 className="sr-only">{t(title)}</h1>

      <div className="iv-photos" aria-hidden="true">
        {scenes.map((entry, i) => {
          const shown = momentOf(entry);
          // Only the photos next to this one are loaded; the rest wait until they are close.
          if (!shown || Math.abs(i - current) > 1) return null;
          return (
            <div
              key={entry.id}
              className="iv-photo"
              data-photo={i}
              data-on={i === current ? "" : undefined}
              style={{ "--d": i - current } as CSSProperties}
            >
              <PhotoLayers moment={shown} first={i === 0} />
            </div>
          );
        })}
      </div>
      <div className="iv-shade" aria-hidden="true" />

      <div ref={scroller} className="iv-scroller" onScroll={sync} tabIndex={-1}>
        {scenes.map((entry, i) => (
          <SceneContext
            key={entry.id}
            value={{
              on: seen[i] ?? false,
              photo: picked[entry.id] ?? 0,
              pickPhoto: (index) => setPicked((all) => ({ ...all, [entry.id]: index })),
            }}
          >
            <section
              id={entry.id}
              className="iv-scene"
              aria-labelledby={`${entry.id}-title`}
              data-seen={seen[i] ? "" : undefined}
              inert={live && (i !== current || album)}
            >
              <div className="iv-scene-in">{entry.node}</div>
            </section>
          </SceneContext>
        ))}
      </div>

      {caption && (
        <p className="iv-album-label" aria-hidden={!album}>
          <b key={caption.year}>{caption.year}</b>
          <span key={caption.text}>{caption.text}</span>
        </p>
      )}

      <div className="iv-dock">
        <div className="iv-steps">
          <Step to={before} dir="back" onGo={() => go(current - 1)} />
          {caption && (
            <button type="button" className="iv-caption" aria-pressed={album} onClick={() => setAlbum((open) => !open)}>
              <Icon name={album ? "close" : "photo"} />
              <span>{album ? t("common.close") : `${caption.year} · ${caption.text}`}</span>
            </button>
          )}
          <Step to={after} dir="next" onGo={() => go(current + 1)} />
        </div>
        <nav aria-label={t("dossier.nav.label")}>
          <ol ref={film} className="iv-film">
            {scenes.map((entry, i) => {
              return (
                <li key={entry.id}>
                  <button type="button" aria-current={i === current ? "true" : undefined} onClick={() => go(i)}>
                    <span>{t(entry.label)}</span>
                    {entry.figure && <b dir="ltr">{entry.figure}</b>}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}

/** Back or on by one scene. Its name is the scene it leads to. */
function Step({ to, dir, onGo }: { to: DeckScene | undefined; dir: "back" | "next"; onGo: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      className="iv-step"
      data-dir={dir}
      disabled={!to}
      aria-label={to ? t(to.label) : undefined}
      onClick={onGo}
    >
      <Icon name="chevron" />
    </button>
  );
}

/**
 * The photo, over its own thumbnail, which the film strip has already fetched: never an empty wall.
 * When a scene changes its photo, the new one fades in over the old one.
 */
function PhotoLayers({ moment, first }: { moment: Moment; first: boolean }) {
  const [stack, setStack] = useState<readonly Moment[]>([moment]);
  const top = stack[stack.length - 1];
  if (top && top.src !== moment.src) setStack([top, moment]);
  return stack.map((layer) => {
    const place = { objectPosition: layer.focus };
    return (
      <div key={layer.src} className="iv-photo-in">
        <Image src={layer.src} alt="" fill sizes="160px" style={place} loading="eager" />
        <Image
          src={layer.src}
          alt=""
          fill
          sizes="(orientation: portrait) 110vh, 100vw"
          style={place}
          loading="eager"
          fetchPriority={first ? "high" : "auto"}
        />
      </div>
    );
  });
}
