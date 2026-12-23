/** Supabase signs its database certificates with its own authority. Public, so committed. */
export const SUPABASE_CA_PATH = "supabase/certs/prod-ca-2021.crt";

/** Ingest runs one job at a time, so one connection is enough. */
export const INGEST_POOL_SIZE = 1;

/** Kept small: every serverless instance holds its own connections to the pooler. */
export const APP_POOL_SIZE = 2;

/** Supabase's pooler: one place per open connection here, */
export const POOLER_SESSION_PORT = 5432;
/** and one place per running query here, which is what a serverless app needs. */
export const POOLER_SHARED_PORT = 6543;
