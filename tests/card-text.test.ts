import { describe, expect, it } from "vitest";
import { fitSize, hasHebrew, layOutHebrew, splitRuns } from "@/features/share/card-text";

describe("Hebrew on share pictures", () => {
  it("puts the first letter furthest right, so נועה is not drawn as העונ", () => {
    const { glyphs, width } = layOutHebrew("נועה");
    const xs = glyphs.map((glyph) => glyph.x);
    expect(xs).toEqual([...xs].sort((a, b) => b - a));
    expect(xs.at(-1)).toBe(0);
    expect(xs[0]).toBeLessThan(width);
    expect(glyphs[0]?.path).toBe(layOutHebrew("נ").glyphs[0]?.path);
  });

  it("has a shape for every Hebrew letter and name mark", () => {
    for (const char of "אבגדהוזחטיכךלמםנןסעפףצץקרשת'-.") {
      expect(layOutHebrew(char).glyphs[0]?.path, char).not.toBe("");
    }
  });

  it("keeps Hebrew and Latin parts in reading order and drops vowel points", () => {
    expect(splitRuns("דני LEO M")).toEqual([
      { hebrew: true, text: "דני" },
      { hebrew: false, text: "LEO M" },
    ]);
    expect(splitRuns("נֹעָה")).toEqual([{ hebrew: true, text: "נעה" }]);
    expect(splitRuns("סבא משה")).toEqual([{ hebrew: true, text: "סבא משה" }]);
    expect(hasHebrew("DANIEL")).toBe(false);
  });

  it("shrinks a long name to one line and leaves a short one big", () => {
    expect(fitSize("נועה", 190, 620)).toBe(190);
    expect(fitSize("שמשששששששששש", 190, 620)).toBeLessThan(80);
  });
});
