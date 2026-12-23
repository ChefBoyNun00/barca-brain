import { connection, NextResponse } from "next/server";
import { getAppDatabase } from "@/server/db/app-database";
import { getLiveVersion } from "@/server/db/queries/live";

/**
 * When the live feed last changed. Open pages ask this instead of redrawing themselves blindly. The
 * host may reuse one answer for a few seconds, so a full house costs the database a handful of reads.
 */
export async function GET() {
  await connection();
  try {
    const version = await getLiveVersion(getAppDatabase());
    return NextResponse.json(
      { version: version?.toISOString() ?? null },
      { headers: { "cache-control": "public, max-age=0, s-maxage=15" } },
    );
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
