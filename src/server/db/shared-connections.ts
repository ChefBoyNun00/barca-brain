import { POOLER_SESSION_PORT, POOLER_SHARED_PORT } from "@/config/database";

const SESSION_ADDRESS = new RegExp(`(\\.pooler\\.supabase\\.com):${POOLER_SESSION_PORT}(?=[/?]|$)`);

/**
 * The same database address on Supabase's shared ("transaction") port. On the session port every
 * open connection keeps one of about 15 places, even while its server copy sleeps, so a burst of
 * visitors locks everyone else out. On the shared port a place is used only while a query runs.
 * Do not use it for code that relies on session state (SET, advisory locks, LISTEN, named statements).
 */
export function withSharedConnections(connectionString: string): string {
  return connectionString.replace(SESSION_ADDRESS, `$1:${POOLER_SHARED_PORT}`);
}
