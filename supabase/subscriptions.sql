-- Migration à exécuter une fois après schema.sql. Aucun accès direct aux profils.
begin;
create schema if not exists wsn_private;
revoke all on schema wsn_private from public, anon, authenticated;
create table wsn_private.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'user' check(role in ('user','admin')),
  suspended boolean not null default false,
  plan text not null default 'free' check(plan in ('free','standard','pro')),
  expires_at timestamptz,
  cycle timestamptz not null default now(),
  parcels integer not null default 0,
  simulations integer not null default 0,
  test_access boolean not null default false,
  check ((plan='free') = (expires_at is null))
);
create table public.om_orders (
  id text primary key, user_id uuid not null references auth.users on delete cascade,
  plan text not null check(plan in ('standard','pro')),
  amount integer not null check((plan='standard' and amount=10000) or (plan='pro' and amount=30000)),
  sandbox boolean not null, created_at timestamptz not null default now(),
  pay_token text unique, notif_token text unique,
  paid_at timestamptz, transaction_id text unique
);
alter table public.om_orders enable row level security;
revoke all on public.om_orders from public, anon, authenticated;
grant select,insert,update on public.om_orders to service_role;
create index om_user_recent on public.om_orders(user_id,created_at desc);

create function wsn_private.signup() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into wsn_private.profiles(id) values(new.id) on conflict do nothing;
  return new;
end $$;
create trigger wsn_signup after insert on auth.users for each row execute function wsn_private.signup();
insert into wsn_private.profiles(id,parcels,simulations)
select u.id,count(p.id) filter(where p.data->>'status' is distinct from 'À acheter'),
count(p.id) filter(where p.data->>'status'='À acheter')
from auth.users u left join public.parcels p on p.user_id=u.id and p.created_at>=now()-interval '720 hours'
group by u.id on conflict do nothing;

-- Projection du cycle courant sans tâche planifiée, y compris en cas d'absence.
create function wsn_private.current_profile(p wsn_private.profiles) returns wsn_private.profiles
language plpgsql stable set search_path='' as $$
begin
  if p.expires_at <= now() then
    p.cycle:=p.expires_at; p.expires_at:=null; p.plan:='free'; p.test_access:=false;
    p.parcels:=0; p.simulations:=0;
  end if;
  if p.cycle+interval '720 hours'<=now() then
    p.cycle:=p.cycle+floor(extract(epoch from now()-p.cycle)/2592000)*interval '720 hours';
    p.parcels:=0; p.simulations:=0;
  end if;
  return p;
end $$;
create function wsn_private.summary(p wsn_private.profiles) returns jsonb
language plpgsql stable set search_path='' as $$
begin
  p:=wsn_private.current_profile(p);
  return to_jsonb(p)||jsonb_build_object('reset_at',p.cycle+interval '720 hours',
    'parcel_limit',case p.plan when 'pro' then 300 when 'standard' then 60 else 10 end,
    'simulation_limit',case p.plan when 'pro' then 500 when 'standard' then 90 else 10 end);
end $$;

create function public.my_subscription() returns jsonb language sql stable security definer set search_path='' as $$
 select wsn_private.summary(p) from wsn_private.profiles p where id=auth.uid()
$$;
create function public.wsn_active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from wsn_private.profiles where id=auth.uid() and not suspended)
$$;
create policy active_parcels on public.parcels as restrictive for all to authenticated
 using ((select public.wsn_active())) with check ((select public.wsn_active()));
create policy active_settings on public.user_settings as restrictive for all to authenticated
 using ((select public.wsn_active())) with check ((select public.wsn_active()));

-- AFTER évite de facturer deux fois INSERT ... ON CONFLICT DO UPDATE.
create function wsn_private.count_usage() returns trigger language plpgsql security definer set search_path='' as $$
declare
  p wsn_private.profiles;
  sim boolean:=coalesce(new.data->>'status'='À acheter',false);
  limits jsonb;
begin
  if tg_op='UPDATE' then
    if old.user_id<>new.user_id or old.id<>new.id then raise exception 'Identifiant immuable'; end if;
    if old.data->>'status' is distinct from 'À acheter' then
      if sim then raise exception 'Impossible de reconvertir un colis en simulation'; end if;
      return new;
    end if;
    if sim then return new; end if;
  end if;
  select * into strict p from wsn_private.profiles where id=new.user_id for update;
  if p.suspended then raise exception 'Compte suspendu'; end if;
  if p.role='admin' then return new; end if;
  p:=wsn_private.current_profile(p);
  limits:=wsn_private.summary(p);
  if sim then
    if p.simulations >= (limits->>'simulation_limit')::int then raise exception 'Quota de simulations atteint'; end if;
    p.simulations:=p.simulations+1;
  else
    if p.parcels >= (limits->>'parcel_limit')::int then raise exception 'Quota de colis atteint'; end if;
    p.parcels:=p.parcels+1;
  end if;
  update wsn_private.profiles set cycle=p.cycle,plan=p.plan,expires_at=p.expires_at,
    parcels=p.parcels,simulations=p.simulations,test_access=p.test_access where id=p.id;
  return new;
end $$;
create trigger wsn_quota after insert or update on public.parcels for each row execute function wsn_private.count_usage();

create function wsn_private.require_admin() returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from wsn_private.profiles where id=auth.uid() and role='admin' and not suspended)
    then raise exception 'Accès administrateur requis' using errcode='42501'; end if;
end $$;
create function public.wsn_users() returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
  perform wsn_private.require_admin();
  return query select wsn_private.summary(p)||jsonb_build_object('email',u.email)
    from wsn_private.profiles p join auth.users u on u.id=p.id order by u.created_at desc;
end $$;

create function wsn_private.assign_plan(target uuid, choice text, test boolean, renew boolean)
returns void language plpgsql set search_path='' as $$
declare p wsn_private.profiles; extend boolean;
begin
  select * into strict p from wsn_private.profiles where id=target for update;
  p:=wsn_private.current_profile(p);
  if p.role='admin' then raise exception 'Administrateur illimité'; end if;
  if test and p.plan<>'free' and not p.test_access then raise exception 'Abonnement réel actif'; end if;
  extend:=renew and p.plan=choice and p.test_access=test and choice<>'free';
  update wsn_private.profiles set plan=choice,test_access=test,
    expires_at=case when choice='free' then null else
      (case when extend then p.expires_at else now() end)+interval '720 hours' end,
    cycle=case when extend then p.cycle else now() end,
    parcels=case when extend then p.parcels else 0 end,
    simulations=case when extend then p.simulations else 0 end where id=target;
end $$;
create function public.wsn_manage(target uuid, action text) returns void language plpgsql security definer set search_path='' as $$
begin
  perform wsn_private.require_admin();
  if not exists(select 1 from wsn_private.profiles where id=target and role='user') then raise exception 'Compte non modifiable'; end if;
  if action in ('suspend','resume') then
    update wsn_private.profiles set suspended=(action='suspend') where id=target;
  elsif action in ('free','standard','pro') then
    perform wsn_private.assign_plan(target,action,false,true);
  else raise exception 'Action inconnue'; end if;
end $$;

-- Seul le serveur, après interrogation de transactionstatus, peut appeler cette fonction.
create function public.wsn_settle(order_ref text, txn text) returns void language plpgsql security definer set search_path='' as $$
declare o public.om_orders;
begin
  select * into strict o from public.om_orders where id=order_ref for update;
  if o.paid_at is not null then return; end if;
  if o.pay_token is null or nullif(trim(txn),'') is null then raise exception 'Paiement incomplet'; end if;
  perform wsn_private.assign_plan(o.user_id,o.plan,o.sandbox,true);
  update public.om_orders set paid_at=now(),transaction_id=txn where id=o.id;
end $$;
revoke all on all functions in schema wsn_private from public,anon,authenticated;
revoke all on function public.wsn_settle(text,text) from public,anon,authenticated;
grant execute on function public.wsn_settle(text,text) to service_role;
revoke all on function public.my_subscription(),public.wsn_active(),public.wsn_users(),public.wsn_manage(uuid,text) from public,anon;
grant execute on function public.my_subscription(),public.wsn_active(),public.wsn_users(),public.wsn_manage(uuid,text) to authenticated;
commit;
