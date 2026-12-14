import type { NewsCategory } from "@/domain/news";

/** What the arrangement needs to know about a story: which one it is, and its topic. */
export type Placeable = { id: string; topic: NewsCategory };

export type FrontLayoutLimits = {
  /** How many stories sit in the numbered "Top stories" list under the lead. */
  top: number;
  /** The fewest stories a topic needs for a card of its own. */
  sectionMin: number;
  /** Stories in a topic card: one large, the rest as rows. */
  sectionSize: number;
  /** How many stories the page shows in all before "More stories". */
  first: number;
  /** Rows kept for "Latest" inside that count, so topic cards never use it all up. */
  latestMin: number;
};

export type FrontLayout<S extends Placeable> = {
  lead: S | null;
  top: S[];
  sections: { topic: NewsCategory; stories: S[] }[];
  /** Everything not placed above, newest-ranked first: shown, then behind "More stories". */
  latest: S[];
  more: S[];
};

/** "Other" is not a topic worth a card: its stories go to "Latest". */
const NO_SECTION: readonly NewsCategory[] = ["other"];

/**
 * Lays out the news front, FotMob-style: one lead story, a numbered list of the next biggest,
 * a card for each topic with enough stories, then the rest under "Latest". Stories arrive ranked,
 * most important first, and keep that order inside every part. Each story appears once.
 */
export function arrangeFront<S extends Placeable>(
  stories: readonly S[],
  topics: readonly NewsCategory[],
  limits: FrontLayoutLimits,
): FrontLayout<S> {
  const [lead = null, ...after] = stories;
  const top = after.slice(0, limits.top);
  const rest = after.slice(limits.top);

  // Topic cards share the opening count with "Latest": a card that would leave too little is skipped.
  let budget = limits.first - (lead ? 1 : 0) - top.length - limits.latestMin;
  const sections: FrontLayout<S>["sections"] = [];
  for (const topic of topics) {
    if (NO_SECTION.includes(topic)) continue;
    const stories = rest.filter((story) => story.topic === topic).slice(0, limits.sectionSize);
    if (stories.length < limits.sectionMin || stories.length > budget) continue;
    sections.push({ topic, stories });
    budget -= stories.length;
  }

  const placed = new Set(sections.flatMap((section) => section.stories.map((story) => story.id)));
  const leftover = rest.filter((story) => !placed.has(story.id));

  const shownSoFar = (lead ? 1 : 0) + top.length + placed.size;
  const room = Math.max(0, limits.first - shownSoFar);
  return { lead, top, sections, latest: leftover.slice(0, room), more: leftover.slice(room) };
}
