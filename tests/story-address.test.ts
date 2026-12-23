import { describe, expect, it } from "vitest";
import { getStoryData } from "@/features/news/get-story-data";

// An address that is not valid percent-encoding is not a story: it must read as "not found",
// never throw (a throw shows the visitor a 500 error page).
describe("getStoryData with a bad address", () => {
  it.each(["%", "%E0%A4%A", "a%zz"])("returns null for %s", async (topic) => {
    await expect(getStoryData(topic)).resolves.toBeNull();
  });
});
