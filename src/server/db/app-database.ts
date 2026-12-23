import { APP_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase, type Database } from "./client";
import { withSharedConnections } from "./shared-connections";

let database: Database | undefined;

/** The web app's connection. DATABASE_URL is the read-only role, so it cannot write. */
export function getAppDatabase(): Database {
  database ??= createDatabase(withSharedConnections(getEnvVars(["DATABASE_URL"]).DATABASE_URL), APP_POOL_SIZE);
  return database;
}
