import { describe, expect, it } from "vitest";
import { NEWS_CATEGORIES, type NewsCategory } from "@/domain/news";
import { arrangeFront } from "@/features/news/front-layout";

const story = (id: string, topic: NewsCategory) => ({ id, topic });
const limits = { top: 2, sectionMin: 2, sectionSize: 3, first: 9, latestMin: 1 };
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe("the news front", () => {
  const stories = [
    story("a", "match"),
    story("b", "transfers"),
    story("c", "club"),
    story("t1", "transfers"),
    story("m1", "match"),
    story("t2", "transfers"),
    story("i1", "injuries"),
    story("t3", "transfers"),
    story("t4", "transfers"),
    story("o1", "other"),
    story("o2", "other"),
    story("m2", "match"),
  ];
  const front = arrangeFront(stories, NEWS_CATEGORIES, limits);

  it("opens with the biggest story, then the next ones in a numbered list", () => {
    expect(front.lead?.id).toBe("a");
    expect(ids(front.top)).toEqual(["b", "c"]);
  });

  it("gives a topic a card only with enough stories, never more than fit, and never 'other'", () => {
    expect(front.sections.map((section) => section.topic)).toEqual(["transfers", "match"]);
    expect(ids(front.sections[0]!.stories)).toEqual(["t1", "t2", "t3"]);
    expect(ids(front.sections[1]!.stories)).toEqual(["m1", "m2"]);
  });

  it("puts every story on the page exactly once, the rest behind 'More stories'", () => {
    const all = [
      ...(front.lead ? [front.lead] : []),
      ...front.top,
      ...front.sections.flatMap((section) => section.stories),
      ...front.latest,
      ...front.more,
    ];
    expect(ids(all).sort()).toEqual(ids(stories).sort());
    // 1 lead + 2 top + 5 in cards = 8, so one more shows before the button.
    expect(ids(front.latest)).toEqual(["i1"]);
    expect(ids(front.more)).toEqual(["t4", "o1", "o2"]);
  });

  it("copes with no stories, and with fewer than the list holds", () => {
    expect(arrangeFront([], NEWS_CATEGORIES, limits)).toEqual({ lead: null, top: [], sections: [], latest: [], more: [] });
    const two = arrangeFront([story("a", "match"), story("b", "club")], NEWS_CATEGORIES, limits);
    expect(ids(two.top)).toEqual(["b"]);
    expect(two.sections).toEqual([]);
  });

  it("on a busy day, stops adding topic cards so 'Latest' still opens with stories", () => {
    const topics = ["transfers", "match", "club", "injuries"] as const;
    const busy = [
      story("lead", "match"),
      story("top1", "club"),
      story("top2", "club"),
      ...topics.flatMap((topic) => [1, 2, 3].map((n) => story(`${topic}${n}`, topic))),
      story("o1", "other"),
      story("o2", "other"),
    ];
    const front = arrangeFront(busy, NEWS_CATEGORIES, { ...limits, first: 12, latestMin: 2 });
    // 1 + 2 + two cards of 3 = 9, leaving 3 rows: a third card would leave none.
    expect(front.sections.map((section) => section.topic)).toEqual(["transfers", "injuries"]);
    expect(front.latest.length).toBe(3);
    const shown = 1 + front.top.length + front.sections.flatMap((section) => section.stories).length + front.latest.length;
    expect(shown).toBe(12);
  });
});
