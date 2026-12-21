-- A hard stop on subscription flooding. The subscribe route is open to anyone, so without a cap
-- someone could fill push_subscriptions and make the alert job (which sends to every row) crawl.
-- A browser already saved can still update its row; only a NEW browser is refused when full.
-- 5000 is far above the real audience; raise it here if the app outgrows it.

create or replace function save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_language text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from push_subscriptions where endpoint = p_endpoint)
     and (select count(*) from push_subscriptions) >= 5000 then
    raise exception 'push subscription limit reached';
  end if;
  insert into push_subscriptions (endpoint, p256dh, auth, language)
  values (p_endpoint, p_p256dh, p_auth, p_language)
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, language = excluded.language;
end;
$$;
