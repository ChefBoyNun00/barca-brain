-- Richer match reports for the Insights page (player numbers, shots, pass network, substitutions)
-- and scouting of the next opponent. Additive only.
--   match_stats.version              which report shape `stats` holds; older rows get fetched again
--   match_stats.opponent_external_id the opponent's provider id, so the import can scout them
--   scouting_matches                 the next opponent's recent matches, told from their side

alter table match_stats add column version int not null default 1;
alter table match_stats add column opponent_external_id text;

create table scouting_matches (
  external_id      text primary key,     -- the provider's match id
  provider         text not null,        -- 'fotmob'
  team_external_id text not null,        -- the scouted team, in the provider's ids
  kickoff_at       timestamptz not null,
  is_home          boolean not null,
  opponent_name    text not null,
  goals_for        int not null,
  goals_against    int not null,
  competition      text not null,
  report           jsonb not null,       -- src/domain/match-stats.ts MatchReport, scouted side as `team`
  version          int not null,
  updated_at       timestamptz not null default now()
);
create index on scouting_matches (team_external_id, kickoff_at desc);

alter table scouting_matches enable row level security;

grant select on scouting_matches to barca_readonly;
create policy readonly_select on scouting_matches for select to barca_readonly using (true);
