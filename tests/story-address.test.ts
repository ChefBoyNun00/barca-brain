import { describe, expect, it } from "vitest";
import { getStoryData, parseTopic } from "@/features/news/get-story-data";

// An address that is not valid percent-encoding is not a story: it must read as "not found",
// never throw (a throw shows the visitor a 500 error page).
describe("getStoryData with a bad address", () => {
  it.each(["%", "%E0%A4%A", "a%zz"])("returns null for %s", async (topic) => {
    await expect(getStoryData(topic)).resolves.toBeNull();
  });
});

describe("a story's address", () => {
  it("allows the letters real labels have, such as ñ, and nothing that is not a label", () => {
    expect(parseTopic("women-copa-reina-logro%C3%B1o")).toBe("women-copa-reina-logroño");
    expect(parseTopic("balde-future")).toBe("balde-future");
    for (const bad of ["../secret", "a b", "<script>", "-x", "a".repeat(81)]) expect(parseTopic(bad)).toBeNull();
  });
});
