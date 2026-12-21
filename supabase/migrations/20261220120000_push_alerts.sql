-- Match alerts (kick-off reminder and full-time result) sent as web push.
--
-- push_subscriptions: one row per browser that opted in. The endpoint is the browser push
--   service's own address for that browser and is unguessable, so it also serves as the key.
--   The row holds no name, email or account: only what the push service needs, plus the language.
-- sent_alerts: one row per (match, kind) already sent, so the 15-minute reruns never repeat one.
--
-- The web app is otherwise read-only. The subscribe route is its one write, and it uses its own
-- role that can do nothing but call the two functions below (see docs/09).
-- The password is not here (this file is in git); set it once, outside the migrations.

create table push_subscriptions (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  language   text not null check (language in ('en', 'he')),
  created_at timestamptz not null default now()
);

create table sent_alerts (
  fixture_id uuid not null references fixtures(id) on delete cascade,
  kind       text not null check (kind in ('kickoff', 'result')),
  sent_at    timestamptz not null default now(),
  primary key (fixture_id, kind)
);

alter table push_subscriptions enable row level security;
alter table sent_alerts enable row level security;

create role barca_push with login nosuperuser nocreatedb nocreaterole noreplication;
grant usage on schema public to barca_push;
-- No table privileges at all. A delete with a WHERE clause would need read access, so instead the
-- role may only call these two functions, which run with the migration owner's rights.

create function save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_language text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into push_subscriptions (endpoint, p256dh, auth, language)
  values (p_endpoint, p_p256dh, p_auth, p_language)
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, language = excluded.language;
$$;

create function remove_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from push_subscriptions where endpoint = p_endpoint;
$$;

revoke all on function save_push_subscription(text, text, text, text) from public;
revoke all on function remove_push_subscription(text) from public;
grant execute on function save_push_subscription(text, text, text, text) to barca_push;
grant execute on function remove_push_subscription(text) to barca_push;
