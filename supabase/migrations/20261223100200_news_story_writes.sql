-- One line for every story Claude is asked to write, rewrites and failures included, because each
-- one costs credit. The hourly run stops at NEWS_STORIES_PER_DAY of them in 24 hours.
-- news_stories cannot answer this: it keeps one row per story, however often it was rewritten.
-- To undo: drop table news_story_writes; (the news job must stop using it first)
create table news_story_writes (
  id         bigserial primary key,
  topic      text not null,
  started_at timestamptz not null default now()
);
create index news_story_writes_started_idx on news_story_writes (started_at desc);
revoke all on news_story_writes from anon, authenticated;
revoke all on sequence news_story_writes_id_seq from anon, authenticated;
alter table news_story_writes enable row level security;
