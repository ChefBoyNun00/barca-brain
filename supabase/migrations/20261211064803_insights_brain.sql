-- The Insights page rebuilt as "the brain": breakdowns of Barça's next matches built from every
-- result in their competitions, not only Barça's. Additive only: three new tables.
--   competition_matches  every match of La Liga and the Champions League this season, from
--                        football-data.org (score and half-time score), so any team can be profiled
--   competition_scorers  every listed scorer in those competitions, so each opponent's danger man
--                        is known; players stay out of `players`, which holds Barça's people
--   match_previews       a short tactical preview of each upcoming Barça fixture, written by Claude
--                        from the numbers in `inputs`, in English and Hebrew

create table competition_matches (
  id              uuid primary key default gen_random_uuid(),
  provider        text not null,         -- 'football-data'
  external_id     text not null,         -- the provider's match id
  competition_id  uuid not null references competitions(id),
  season          int not null,
  round           text,                  -- 'Matchday 12', 'Round of 16'…, as on fixtures
  kickoff_at      timestamptz not null,
  status          text not null,         -- src/domain/football.ts FixtureStatus
  home_team_id    uuid not null references teams(id),
  away_team_id    uuid not null references teams(id),
  home_goals      int,
  away_goals      int,
  home_goals_ht   int,
  away_goals_ht   int,
  updated_at      timestamptz not null default now(),
  unique (provider, external_id)
);
create index on competition_matches (competition_id, season, kickoff_at);

create table competition_scorers (
  provider            text not null,
  player_external_id  text not null,     -- the provider's player id
  competition_id      uuid not null references competitions(id),
  season              int not null,
  team_id             uuid not null references teams(id),
  player_name         text not null,
  matches_played      int,
  goals               int not null,
  assists             int,
  penalties           int,
  updated_at          timestamptz not null default now(),
  primary key (provider, player_external_id, competition_id, season)
);
create index on competition_scorers (team_id, season);

create table match_previews (
  fixture_id      uuid primary key references fixtures(id) on delete cascade,
  model           text not null,
  prompt_version  text not null,
  inputs_hash     text not null,         -- a new hash (new results, new table) writes a new preview
  inputs          jsonb not null,        -- exactly what the model was given
  preview_en      jsonb not null,        -- headline, standfirst, body[], keyFacts[]
  preview_he      jsonb,                 -- the same in Hebrew; null until translated
  created_at      timestamptz not null default now()
);

alter table competition_matches enable row level security;
alter table competition_scorers enable row level security;
alter table match_previews enable row level security;

grant select on competition_matches to barca_readonly;
grant select on competition_scorers to barca_readonly;
grant select on match_previews to barca_readonly;
create policy readonly_select on competition_matches for select to barca_readonly using (true);
create policy readonly_select on competition_scorers for select to barca_readonly using (true);
create policy readonly_select on match_previews for select to barca_readonly using (true);
