import { beforeEach, describe, expect, it } from "vitest";
import { PERSON_NAMES_HE } from "@/config/names-he";
import type { SeasonMatch } from "@/domain/home";
import { listSubscriptions, saveSubscription } from "@/server/db/queries/push-subscriptions";
import { alertMessage } from "@/server/push/alert-text";
import { isPushEndpoint, subscribeBodySchema } from "@/server/push/endpoint";
import { runAlerts, type SendPush } from "@/server/push/send-alerts";
import { createEmptyDatabase } from "./helpers/ingested-database";

const FCM = "https://fcm.googleapis.com/fcm/send/abc123";
const now = new Date("2026-12-20T18:00:00Z");

function match(over: Partial<SeasonMatch> = {}): SeasonMatch {
  return {
    id: "00000000-0000-0000-0000-0000000000a1",
    kickoffAt: new Date(now.getTime() + 30 * 60_000),
    status: "scheduled",
    competition: "Primera Division",
    isLeague: true,
    round: "Matchday 18",
    opponent: { id: "t1", name: "RCD Espanyol de Barcelona", logoUrl: null },
    isHome: true,
    goalsFor: null,
    goalsAgainst: null,
    halfTimeFor: null,
    halfTimeAgainst: null,
    ...over,
  };
}

describe("push endpoint check", () => {
  it("accepts the big browsers' push services", () => {
    expect(isPushEndpoint(FCM)).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/QAbc")).toBe(true);
    expect(isPushEndpoint("https://db5p.notify.windows.com/?token=x")).toBe(true);
  });
  it("refuses anything else", () => {
    for (const bad of [
      "http://fcm.googleapis.com/x",
      "https://evil.example.com/x",
      "https://fcm.googleapis.com.evil.com/x",
      "https://user:pw@fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://127.0.0.1/x",
      "not a url",
      `${FCM}/${"a".repeat(1000)}`,
    ]) {
      expect(isPushEndpoint(bad), bad).toBe(false);
    }
  });
  it("needs both keys and a known language", () => {
    const ok = { endpoint: FCM, keys: { p256dh: "BNcRdreALRFXTkOO", auth: "tBHItJI5svbpez7K" }, language: "he" };
    expect(subscribeBodySchema.safeParse(ok).success).toBe(true);
    expect(subscribeBodySchema.safeParse({ ...ok, language: "fr" }).success).toBe(false);
    expect(subscribeBodySchema.safeParse({ ...ok, keys: { p256dh: "x" } }).success).toBe(false);
  });
});

describe("alert wording", () => {
  it("puts the sides in the order the app shows them, in each language", () => {
    const home = alertMessage("kickoff", match(), "en");
    expect(home.title).toBe("Kick-off in about an hour");
    expect(home.body).toContain("Barça – RCD Espanyol");
    const away = alertMessage("result", match({ status: "finished", isHome: false, goalsFor: 2, goalsAgainst: 1 }), "en");
    expect(away.body).toBe("RCD Espanyol de Barcelona 1–2 Barça");
    expect(away.url).toBe("/matches/00000000-0000-0000-0000-0000000000a1");
    expect(alertMessage("kickoff", match(), "he").title).not.toBe(home.title);
  });

  it("names a scorer in the reader's letters, or not at all", () => {
    const goal = (player: string) =>
      match({
        status: "live",
        live: {
          phase: "second-half",
          minute: 66,
          goalsFor: 1,
          goalsAgainst: 0,
          lastGoal: { player, minute: 66, addedMinute: null, forBarca: true },
          updatedAt: now,
        },
      });
    expect(alertMessage("goal", goal("Lamine Yamal"), "he").body).toContain(PERSON_NAMES_HE["Lamine Yamal"]?.full);
    expect(alertMessage("goal", goal("Lamine Yamal"), "en").body).toContain("Lamine Yamal 66′");
    // No Hebrew name known: the score alone, never English letters in a Hebrew alert.
    const unknown = alertMessage("goal", goal("Some Newcomer"), "he");
    expect(unknown.body).not.toContain("Newcomer");
    expect(unknown.body).toContain("0–1"); // Barça on the right, so its goal is on the right too.
  });
});

describe("sending alerts", () => {
  let db: Awaited<ReturnType<typeof createEmptyDatabase>>;
  const sub = (n: number, language: "en" | "he" = "en") => ({
    endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
    p256dh: "BNcRdreALRFXTkOO",
    auth: "tBHItJI5svbpez7K",
    language,
  });
  beforeEach(async () => {
    db = await createEmptyDatabase();
    await db.pg.exec(`insert into fixtures (id, season, kickoff_at, status)
      values ('00000000-0000-0000-0000-0000000000a1', 2026, '2026-12-20T18:30:00Z', 'scheduled')`);
  });

  it("saving the same browser twice keeps one row, with the newest language", async () => {
    await saveSubscription(db.database, sub(1, "en"));
    await saveSubscription(db.database, sub(1, "he"));
    const rows = await listSubscriptions(db.database);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.language).toBe("he");
  });

  it("sends once per match and kind, however often the job runs", async () => {
    await saveSubscription(db.database, sub(1));
    await saveSubscription(db.database, sub(2, "he"));
    const sent: string[] = [];
    const send: SendPush = async (s, m) => {
      sent.push(`${s.endpoint}|${m.title}`);
      return "sent";
    };
    const first = await runAlerts({ db: db.database, matches: [match()], send, now });
    const second = await runAlerts({ db: db.database, matches: [match()], send, now });
    expect(first).toEqual({ due: 1, sent: 2, gone: 0, failed: 0 });
    expect(second.sent).toBe(0);
    expect(sent).toHaveLength(2);
  });

  it("removes a subscription the push service says is gone, and keeps the rest", async () => {
    await saveSubscription(db.database, sub(1));
    await saveSubscription(db.database, sub(2));
    const send: SendPush = async (s) => (s.endpoint.endsWith("/1") ? "gone" : "sent");
    const summary = await runAlerts({ db: db.database, matches: [match()], send, now });
    expect(summary).toMatchObject({ sent: 1, gone: 1 });
    expect((await listSubscriptions(db.database)).map((s) => s.endpoint)).toEqual([sub(2).endpoint]);
  });

  it("does nothing, and reads no subscribers, when nothing is due", async () => {
    const send: SendPush = async () => {
      throw new Error("should not send");
    };
    const summary = await runAlerts({ db: db.database, matches: [match({ kickoffAt: new Date(now.getTime() + 5 * 3_600_000) })], send, now });
    expect(summary.due).toBe(0);
  });
});

describe("the subscribe role", () => {
  it("can save and drop a subscription through the functions, and touch nothing else", async () => {
    const { pg } = await createEmptyDatabase();
    await pg.exec(`set role barca_push`);
    await pg.query(`select save_push_subscription('https://fcm.googleapis.com/x', 'a', 'b', 'en')`);
    await pg.query(`select save_push_subscription('https://fcm.googleapis.com/x', 'a2', 'b2', 'he')`);
    await expect(pg.query(`select * from push_subscriptions`)).rejects.toThrow(/permission denied/);
    await expect(pg.query(`insert into push_subscriptions (endpoint, p256dh, auth, language) values ('e','a','b','en')`)).rejects.toThrow(/permission denied/);
    await expect(pg.query(`delete from push_subscriptions`)).rejects.toThrow(/permission denied/);
    await expect(pg.query(`select * from sent_alerts`)).rejects.toThrow(/permission denied/);
    await pg.query(`select remove_push_subscription('https://fcm.googleapis.com/x')`);
    await pg.exec(`reset role`);
    expect((await pg.query(`select * from push_subscriptions`)).rows).toHaveLength(0);
  });
});
