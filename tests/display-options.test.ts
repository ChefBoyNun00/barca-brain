import { describe, expect, it } from "vitest";
import { DISPLAY_STORAGE_KEY, DISPLAY_SWITCHES } from "@/config/accessibility";
import { DEFAULT_DISPLAY, DISPLAY_SCRIPT, parseDisplay, serializeDisplay, type DisplayOptions } from "@/features/accessibility/display";

/** Runs the pre-paint script against a stand-in page and says what it did to <html>. */
function runScript(saved: string | null) {
  const attributes: string[] = [];
  const root = { style: { fontSize: "" }, setAttribute: (name: string) => attributes.push(name) };
  const storage = { getItem: (key: string) => (key === DISPLAY_STORAGE_KEY ? saved : null) };
  new Function("document", "localStorage", DISPLAY_SCRIPT)({ documentElement: root }, storage);
  return { fontSize: root.style.fontSize, attributes };
}

const all: DisplayOptions = { text: 150, contrast: true, calm: true, underline: true, spacing: true };

describe("display options", () => {
  it("come back as they were saved", () => {
    expect(parseDisplay(serializeDisplay(all))).toEqual(all);
  });

  it("fall back to the normal look when what is saved makes no sense", () => {
    for (const bad of [null, "x", "null", "{}", JSON.stringify({ version: 1, ...all, text: 900 })]) {
      expect(parseDisplay(bad)).toEqual(DEFAULT_DISPLAY);
    }
  });

  it("are on the page before the first paint, and never with a value we did not write", () => {
    expect(runScript(serializeDisplay(all))).toEqual({
      fontSize: "150%",
      attributes: ["data-large", ...DISPLAY_SWITCHES.map((name) => `data-${name}`)],
    });
    expect(runScript(serializeDisplay(DEFAULT_DISPLAY))).toEqual({ fontSize: "", attributes: [] });
    for (const bad of [null, "x", JSON.stringify({ version: 1, text: "9999px" })]) {
      expect(runScript(bad)).toEqual({ fontSize: "", attributes: [] });
    }
  });
});
