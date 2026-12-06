-- Team numbers for each Barça match (possession, xG, shots…) and past meetings with the next
-- opponent, from FotMob. Feeds the Insights page. Like match_rooms, each column holds the app's
-- own checked shape (src/domain/match-stats.ts), never FotMob's raw reply, replaced as a whole.
--   stats         filled once a match is played
--   head_to_head  filled for the next match, before it is played

create table match_stats (
  fixture_id   uuid primary key references fixtures(id) on delete cascade,
  provider     text not null,           -- 'fotmob'
  external_id  text not null,           -- the provider's match id
  stats        jsonb,
  head_to_head jsonb,
  updated_at   timestamptz not null default now()
);

alter table match_stats enable row level security;

grant select on match_stats to barca_readonly;
create policy readonly_select on match_stats for select to barca_readonly using (true);
