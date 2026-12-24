import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { createNewsAi } from "@/server/ai/news-ai";

/** A stand-in for Claude that keeps the instructions it was sent. */
function recordingClient(answer: unknown) {
  const systems: string[] = [];
  const client = {
    messages: {
      parse: async ({ system }: { system: string }) => {
        systems.push(system);
        return { parsed_output: answer, stop_reason: "end_turn" };
      },
    },
  } as unknown as Anthropic;
  return { client, systems };
}

describe("what the news instructions say about records and contracts", () => {
  it("keeps a single-season record a single-season record when an article is read", async () => {
    const { client, systems } = recordingClient({ articles: [] });
    await createNewsAi(client).translate([], { squad: [], topics: [] });
    expect(systems[0]).toContain("Say exactly which record it is");
    // The older rules are still there.
    expect(systems[0]).toContain("relevant: true only if it tells a Barça fan something that matters about Barça.");
  });

  it("does the same in the briefing, and never calls an agreement a signing", async () => {
    const { client, systems } = recordingClient({ headline: "x", bullets: [] });
    await createNewsAi(client).writeBriefing([]);
    expect(systems[0]).toContain("Say exactly which record it is");
    expect(systems[0]).toContain('An agreement is not yet a signing');
    expect(systems[0]).toContain('Never write "according to" or name an outlet.');
  });
});
