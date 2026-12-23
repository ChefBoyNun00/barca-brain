-- supabase-only: needs pg_cron and the start_github_workflow function from the news timer.
-- Starts the "Live match" job on GitHub while a Barça match is near or being played.
--
-- Every 10 minutes this looks in our own tables and starts nothing on a day without a match. While
-- scores keep arriving it starts nothing more, and a run that dies is replaced within minutes.
-- To undo: select cron.unschedule('live-match');

create or replace function private.start_live_match()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.fixtures f
    join public.external_ids e
      on e.entity_type = 'team' and e.provider = 'football-data' and e.external_id = '81'
     and e.internal_id in (f.home_team_id, f.away_team_id)
    left join public.live_matches l on l.fixture_id = f.id
    where f.status in ('scheduled', 'live')
      and f.kickoff_at between now() - interval '210 minutes' and now() + interval '75 minutes'
      -- Midnight UTC means "time not set yet" (see isKickoffTimeKnown).
      and (f.kickoff_at at time zone 'UTC')::time <> '00:00'
      and coalesce(l.phase, '') not in ('finished', 'called-off')
      -- A run is already going when the score was read lately (its slowest pace is every 10 minutes).
      and coalesce(l.updated_at, '-infinity') < now() - interval '12 minutes'
  ) then
    return null;
  end if;
  return private.start_github_workflow('ChefBoyNun00/barca-brain', 'live-match.yml');
end;
$$;

revoke all on function private.start_live_match() from public;

select cron.schedule('live-match', '*/10 * * * *', $$select private.start_live_match()$$);
