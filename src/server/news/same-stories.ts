import type { TopicToCheck } from "./types";

/** Articles under `from` move to `into`, so the page shows one story instead of several. */
export type TopicMerge = { into: string; from: string[] };

/**
 * Turns the model's groups into merges we trust. Only labels we sent count, a label is used by
 * one group at most, and the label kept is the one most articles carry (the newest on a tie),
 * so the story's existing write-up and link survive.
 */
export function planMerges(groups: string[][], topics: TopicToCheck[]): TopicMerge[] {
  // Topics arrive newest first, so the position breaks ties towards the newest label.
  const rank = new Map(topics.map((topic, index) => [topic.topic, { ...topic, index }]));
  const used = new Set<string>();
  const merges: TopicMerge[] = [];
  for (const group of groups) {
    const labels = [...new Set(group)].filter((label) => rank.has(label) && !used.has(label));
    if (labels.length < 2) continue;
    labels.forEach((label) => used.add(label));
    const [into, ...from] = labels.sort((a, b) => {
      const left = rank.get(a)!;
      const right = rank.get(b)!;
      return right.articles - left.articles || left.index - right.index;
    });
    merges.push({ into: into!, from });
  }
  return merges;
}
