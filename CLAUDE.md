# CLAUDE.md — barca-brain repo

> Put this file at the repo root. Claude Code reads it automatically.
> Full context lives in the project docs (01–09). Keep this file short.

## What this is
AI-native FC Barcelona app. Ingest football API data → Postgres (Supabase) → Next.js app,
with "Ask Barça": Claude answers questions using typed tools over our DB.

## Commands
- `npm run dev` — local app
- `npm run ingest` — run ingest jobs (needs `DATABASE_URL_INGEST`, `FOOTBALL_DATA_KEY`)
- `npm run news` — read and translate the Spanish press (needs `DATABASE_URL_INGEST`; translation needs `ANTHROPIC_API_KEY`)
- `npm run matchday` — refresh the Matchday Room from FotMob's unofficial API (needs `DATABASE_URL_INGEST`, `FOOTBALL_PROVIDER`); runs every 15 min on GitHub
- `npm test` — vitest
- `npm run eval` — Ask Barça accuracy eval
- `npx supabase migration new <name>` — new migration (never edit applied ones)

## Layer rules (do not break)
- Only `src/server/providers/*` talks to football APIs. Raw API types never leave that folder.
- Only `src/server/db/queries/*` contains SQL. App and AI tools call query functions.
- AI tools never write to the DB; app uses the read-only DB role.
- IDs, season, model names, limits live in `src/config/`. Never inline them.
- New provider / tool / ingest job = new file + one registry line.

## Scope and Hebrew (Daniel's rule, do not break)
- Change only the section Daniel asked about. A layout, colour or motion change never touches wording, in any language.
- Never edit Hebrew text, names, fonts or Hebrew prompts unless he asked for that. If one looks wrong, tell him; don't fix it in passing.
- Before starting a branch, look for pushed but unmerged Hebrew fixes and include them, so a preview never shows older Hebrew.
- Before saying done: read the diff for Hebrew letters (there should be none unless asked) and look at the changed pages in Hebrew at phone width. An English headline in Hebrew mode is a failure.

## Working rules
- Before changing code: what changes, what doesn't, blast radius, rollback.
- Never mix refactor + feature in one change.
- TypeScript strict, zod at every external boundary.
- Every async UI has loading / error / empty states.
- Shortcuts: `// TODO(debt): what — why — proper fix`.
- After writing code: list unhandled edge cases and assumptions.
- Explain key parts of each change to Daniel in plain language — he's learning.
