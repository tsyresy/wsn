-- Exécuter une fois après subscriptions.sql. Aucun accès direct depuis le navigateur.
begin;
create table wsn_private.demo_trials (
  trial_day date not null,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  primary key(trial_day,fingerprint)
);
revoke all on wsn_private.demo_trials from public,anon,authenticated;

create function public.wsn_claim_demo(trial_day date, fingerprint text)
returns boolean language plpgsql security definer set search_path='' as $$
declare today date := (clock_timestamp() at time zone 'Indian/Antananarivo')::date;
begin
  if trial_day is distinct from today then raise exception 'Invalid trial day'; end if;
  delete from wsn_private.demo_trials t where t.trial_day < today;
  insert into wsn_private.demo_trials values ($1,$2) on conflict do nothing;
  return found;
end $$;
revoke all on function public.wsn_claim_demo(date,text) from public,anon,authenticated;
grant execute on function public.wsn_claim_demo(date,text) to service_role;
commit;
