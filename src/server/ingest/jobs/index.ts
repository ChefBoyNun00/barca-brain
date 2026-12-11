import { competitionMatchesJob } from "./competition-matches";
import { fixturesJob } from "./fixtures";
import { playerPhotosJob } from "./player-photos";
import { scorersJob } from "./scorers";
import { squadJob } from "./squad";
import { standingsJob } from "./standings";
import type { IngestJob } from "./types";

/** Order matters: fixtures creates the teams and competitions the others look up. */
export const INGEST_JOBS: readonly IngestJob[] = [
  fixturesJob,
  squadJob,
  scorersJob,
  standingsJob,
  competitionMatchesJob,
  playerPhotosJob,
];

/** After a Barça match: fixtures for the result, then the table. Two jobs, three requests. */
export const AFTER_MATCH_JOBS: readonly IngestJob[] = [fixturesJob, standingsJob];
