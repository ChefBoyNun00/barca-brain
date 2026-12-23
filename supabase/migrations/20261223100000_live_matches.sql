-- Live scores, kept apart from `fixtures` on purpose: the football-data ingest rewrites a fixture's
-- status and goals as a whole, so a slow reply from it would wipe a live score. The app shows this
-- row until football-data has the final result (see src/domain/live.ts).
-- To undo: drop table live_matches; (the pages must stop reading it first)

create table live_matches (
  fixture_id  uuid primary key references fixtures(id) on delete cascade,
  provider    text not null,
  external_id text not null,
  phase       text not null,          -- src/domain/live.ts: LIVE_PHASES
  minute      int,
  home_goals  int,
  away_goals  int,
  last_goal   jsonb,                  -- { player, minute, addedMinute, forBarca }
  details     jsonb not null,         -- same checked shape as match_rooms.details
  updated_at  timestamptz not null
);

revoke all on live_matches from anon, authenticated;
alter table live_matches enable row level security;
grant select on live_matches to barca_readonly;
create policy readonly_select on live_matches for select to barca_readonly using (true);

-- Goal and lineup alerts. `detail` holds the score for a goal ("2-1"), so each goal is sent once.
alter table sent_alerts add column detail text not null default '';
alter table sent_alerts drop constraint sent_alerts_pkey;
alter table sent_alerts add primary key (fixture_id, kind, detail);
alter table sent_alerts drop constraint sent_alerts_kind_check;
alter table sent_alerts add constraint sent_alerts_kind_check
  check (kind in ('kickoff', 'result', 'lineup', 'goal'));

-- Breaking news alerts: one per story, ever.
create table sent_news_alerts (
  topic   text primary key,
  sent_at timestamptz not null default now()
);
revoke all on sent_news_alerts from anon, authenticated;
alter table sent_news_alerts enable row level security;
