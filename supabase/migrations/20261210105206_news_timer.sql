-- supabase-only: needs pg_cron, pg_net and Vault, so the throwaway test database skips this file.
-- A reliable timer for the news job.
--
-- GitHub runs scheduled jobs late or not at all when it is busy: the "hourly" news job ran only two
-- or three times a day. A job started through GitHub's API ("workflow_dispatch") is not skipped that
-- way, so the database's own timer (pg_cron) asks GitHub to start it every hour, through pg_net.
--
-- The GitHub token lives in Supabase Vault, never in this file or in git. Until it is stored, the
-- timer runs but starts nothing, and the news job keeps its old GitHub schedule as a backup.
-- Store it once, in the Supabase SQL editor (a fine-grained token for this repository only, with
-- "Actions: Read and write"):
--   select vault.create_secret('<token>', 'github_workflow_token');
--
-- To see whether it works: select * from cron.job_run_details order by start_time desc limit 5;
-- and GitHub's answer (204 means started): select * from net._http_response order by created desc limit 5;
-- To undo: select cron.unschedule('news-hourly');

create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists private;
revoke all on schema private from public;

-- Starts one GitHub Actions workflow on the main branch. Returns pg_net's request id, or null
-- when the token is not stored yet.
create or replace function private.start_github_workflow(repository text, workflow text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text;
begin
  select decrypted_secret into token
  from vault.decrypted_secrets
  where name = 'github_workflow_token';

  if token is null then
    raise notice 'No github_workflow_token in Vault, so % was not started.', workflow;
    return null;
  end if;

  return net.http_post(
    url := format('https://api.github.com/repos/%s/actions/workflows/%s/dispatches', repository, workflow),
    body := jsonb_build_object('ref', 'main'),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || token,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'barca-brain-timer'
    )
  );
end;
$$;

revoke all on function private.start_github_workflow(text, text) from public;

-- Every hour at 23 minutes past (UTC), like the old GitHub schedule.
select cron.schedule(
  'news-hourly',
  '23 * * * *',
  $$select private.start_github_workflow('ChefBoyNun00/barca-brain', 'news.yml')$$
);
