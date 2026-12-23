import { describe, expect, it } from "vitest";
import { withSharedConnections } from "@/server/db/shared-connections";

const POOLER = "aws-1-eu-central-1.pooler.supabase.com";

describe("withSharedConnections", () => {
  it("moves the web app from the session port to the shared one", () => {
    expect(withSharedConnections(`postgresql://reader.ref:pw@${POOLER}:5432/postgres`)).toBe(
      `postgresql://reader.ref:pw@${POOLER}:6543/postgres`,
    );
  });

  it("keeps the password and options exactly as written", () => {
    expect(withSharedConnections(`postgresql://reader.ref:a%40b:5432@${POOLER}:5432/postgres?x=5432`)).toBe(
      `postgresql://reader.ref:a%40b:5432@${POOLER}:6543/postgres?x=5432`,
    );
  });

  it("leaves an address that is already shared alone", () => {
    const shared = `postgresql://reader.ref:pw@${POOLER}:6543/postgres`;
    expect(withSharedConnections(shared)).toBe(shared);
  });

  it("leaves other databases alone: only Supabase's pooler has the second port", () => {
    for (const url of [
      "postgresql://postgres:pw@localhost:5432/postgres",
      "postgresql://postgres:pw@db.ref.supabase.co:5432/postgres",
    ]) {
      expect(withSharedConnections(url)).toBe(url);
    }
  });
});
