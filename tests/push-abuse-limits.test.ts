import { describe, expect, it } from "vitest";
import { saveSubscription } from "@/server/db/queries/push-subscriptions";
import { createRateLimiter } from "@/server/push/rate-limit";
import { createEmptyDatabase } from "./helpers/ingested-database";

describe("rate limiter", () => {
  it("lets a caller through up to the limit, then refuses", () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 1000, now: () => 0 });
    expect([1, 2, 3, 4].map(() => limiter.allow("a"))).toEqual([true, true, true, false]);
  });

  it("counts each caller separately", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0 });
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("b")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
  });

  it("lets a caller back in once the window has passed", () => {
    let time = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => time });
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
    time = 1001;
    expect(limiter.allow("a")).toBe(true);
  });

  it("does not grow without bound when many different callers arrive", () => {
    let time = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => time, maxCallers: 10 });
    for (let i = 0; i < 100; i += 1) {
      time += 1;
      limiter.allow(`caller-${i}`);
    }
    expect(limiter.size()).toBeLessThanOrEqual(10);
  });
});

const sub = (n: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  p256dh: "AAAAAAAAAAAA",
  auth: "AAAAAAAAAAAA",
  language: "en" as const,
});

describe("subscriber cap in the database", () => {
  it("refuses a new browser once the table is full, but still updates one already saved", async () => {
    const { database, pg } = await createEmptyDatabase();
    await pg.query(
      `insert into push_subscriptions (endpoint, p256dh, auth, language)
       select 'https://fcm.googleapis.com/fcm/send/' || n, 'AAAAAAAAAAAA', 'AAAAAAAAAAAA', 'en'
       from generate_series(1, 5000) n`,
    );
    await expect(saveSubscription(database, sub(999_999))).rejects.toThrow();
    await expect(saveSubscription(database, { ...sub(1), language: "he" })).resolves.toBeUndefined();
    const { rows } = await pg.query(`select language from push_subscriptions where endpoint = $1`, [sub(1).endpoint]);
    expect(rows[0]).toEqual({ language: "he" });
  });
});
