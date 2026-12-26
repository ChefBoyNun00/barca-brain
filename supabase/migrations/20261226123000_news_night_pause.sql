-- supabase-only: needs pg_cron (see news_timer), so the throwaway test database skips this file.
-- The news rests at night, to spend less Claude credit: no run from midnight to 06:00 in Israel.
-- The first morning run (06:23) picks up what came in overnight and writes the day's briefing.
--
-- pg_cron counts in UTC, so the hour is checked in Israel time here: it stays right when the clocks
-- change. Same job name as before, so this replaces the round-the-clock timer.
--
-- To undo: run the cron.schedule at the end of news_timer again.
select cron.schedule(
  'news-hourly',
  '23 * * * *',
  $$select private.start_github_workflow('ChefBoyNun00/barca-brain', 'news.yml')
    where extract(hour from now() at time zone 'Asia/Jerusalem') >= 6$$
);
