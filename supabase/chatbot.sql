-- Exécuter une seule fois sur la base Woosensi après subscriptions.sql.
begin;
create table wsn_private.chatbot_usage (
  user_id uuid primary key references wsn_private.profiles(id) on delete cascade,
  usage_day date not null,
  uses smallint not null check (uses between 1 and 5)
);
revoke all on wsn_private.chatbot_usage from public, anon, authenticated;

-- Le compte provient exclusivement du JWT vérifié par Supabase.
create function public.wsn_claim_chatbot() returns text
language plpgsql security definer set search_path='' as $$
declare
  p wsn_private.profiles;
  today date;
begin
  select * into p from wsn_private.profiles where id=auth.uid() for update;
  if not found or p.suspended then return 'denied'; end if;
  if p.role='admin' then return 'allowed'; end if;
  if p.plan<>'pro' or p.expires_at is null or p.expires_at<=clock_timestamp() then
    return 'denied';
  end if;
  today := (clock_timestamp() at time zone 'Indian/Antananarivo')::date;
  insert into wsn_private.chatbot_usage as u(user_id,usage_day,uses)
  values (p.id,today,1)
  on conflict (user_id) do update
    set usage_day=today, uses=case when u.usage_day<today then 1 else u.uses+1 end
    where u.usage_day<today or (u.usage_day=today and u.uses<5);
  if not found then return 'limit'; end if;
  return 'allowed';
end $$;
revoke all on function public.wsn_claim_chatbot() from public, anon;
grant execute on function public.wsn_claim_chatbot() to authenticated;
commit;
