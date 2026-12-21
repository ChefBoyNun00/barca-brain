import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnvVars } from "@/config/env";
import { SUBSCRIBE_LIMIT, SUBSCRIBE_WINDOW_MS } from "@/config/push";
import { createDatabase } from "@/server/db/client";
import { saveSubscription, unsubscribeBrowser } from "@/server/db/queries/push-subscriptions";
import { subscribeBodySchema, unsubscribeBodySchema } from "@/server/push/endpoint";
import { createRateLimiter } from "@/server/push/rate-limit";

/** The web app's one write. It connects as a role that can only call two functions that save or drop a subscription. */
const POOL_SIZE = 1;
/** A subscription is about 400 bytes; anything much bigger is not one. */
const MAX_BODY_BYTES = 4_000;

const limiter = createRateLimiter({ limit: SUBSCRIBE_LIMIT, windowMs: SUBSCRIBE_WINDOW_MS });

/** The visitor's address as the host reports it (the first one is the visitor; later ones are proxies). */
function callerOf(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function tooMany() {
  return NextResponse.json({ error: "too many requests" }, { status: 429 });
}

async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T> | null> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function withDatabase<T>(work: (db: ReturnType<typeof createDatabase>) => Promise<T>): Promise<T> {
  const { DATABASE_URL_PUSH } = getEnvVars(["DATABASE_URL_PUSH"]);
  const database = createDatabase(DATABASE_URL_PUSH, POOL_SIZE);
  try {
    return await work(database);
  } finally {
    await database.close();
  }
}

export async function POST(request: Request) {
  if (!limiter.allow(callerOf(request))) return tooMany();
  const body = await readBody(request, subscribeBodySchema);
  if (!body) return NextResponse.json({ error: "bad subscription" }, { status: 400 });
  try {
    await withDatabase((db) =>
      saveSubscription(db, {
        endpoint: body.endpoint,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
        language: body.language,
      }),
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "could not save" }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (!limiter.allow(callerOf(request))) return tooMany();
  const body = await readBody(request, unsubscribeBodySchema);
  if (!body) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    await withDatabase((db) => unsubscribeBrowser(db, body.endpoint));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "could not remove" }, { status: 503 });
  }
}
