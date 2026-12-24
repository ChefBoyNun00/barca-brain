import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { createNewsAi } from "@/server/ai/news-ai";

const briefing = { headline: "Bernal signs", bullets: [{ text: "The club announced it.", topic: "bernal-renewal" }] };

/** A stand-in for Claude that keeps the instructions it was sent. */
function recordingClient() {
  const systems: string[] = [];
  const client = {
    messages: {
      parse: async ({ system }: { system: string }) => {
        systems.push(system);
        return { parsed_output: { headline: "ברנאל חתם", bullets: [{ text: "כך הודיע המועדון.", topic: "x" }] }, stop_reason: "end_turn" };
      },
    },
  } as unknown as Anthropic;
  return { client, systems };
}

describe("the Hebrew briefing", () => {
  it("is asked for with the right word for a goal record and a masculine club", async () => {
    const { client, systems } = recordingClient();
    await createNewsAi(client).briefingToHebrew(briefing);
    expect(systems).toHaveLength(1);
    expect(systems[0]).toContain('A goalscoring record is "שיא הכיבושים"');
    expect(systems[0]).toContain('"המועדון הודיע"');
    // The older rules are still there.
    expect(systems[0]).toContain("Never swap who won");
    expect(systems[0]).toContain("Copy each topic label exactly as given");
  });
});
