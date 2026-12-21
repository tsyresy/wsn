-- À exécuter une fois après subscriptions.sql. La planification est séparée.
begin;
create table wsn_private.mail_changes(
 id bigint generated always as identity primary key,
 parcel uuid not null references public.parcels(id) on delete cascade,
 status text not null, recorded timestamptz not null default now()
);
create index mail_changes_parcel on wsn_private.mail_changes(parcel,recorded);
create table wsn_private.mail_scans(
 owner uuid primary key references auth.users on delete cascade, checked timestamptz not null
);
create table wsn_private.mail_receipts(
 owner uuid references auth.users on delete cascade, event_key text, lease uuid not null,
 reserved timestamptz not null default now(), sent timestamptz,
 primary key(owner,event_key)
);
create index mail_receipts_lease on wsn_private.mail_receipts(lease);
create table wsn_private.mail_tickets(ticket uuid primary key default gen_random_uuid(), issued timestamptz not null default now());

-- Le destinataire et les droits viennent exclusivement de la base.
create view wsn_private.mail_accounts as
 select p.id as owner,u.email,case when p.role='admin' then 'admin' else p.plan end as tier,
 p.expires_at as expires,coalesce(s.data->'modes','[]'::jsonb) as modes
 from wsn_private.profiles p join auth.users u on u.id=p.id
 left join public.user_settings s on s.user_id=p.id
 where not p.suspended and u.email_confirmed_at is not null and u.email is not null
 and (p.role='admin' or (p.plan in ('standard','pro') and p.expires_at>now()))
 and s.data->>'emailNotifications' is distinct from 'false';

create function wsn_private.mail_status() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.data->>'status' is not distinct from new.data->>'status' then return new; end if;
 if new.data->>'status' in ('Payé','En livraison en Chine','À l’entrepôt','Vers Madagascar','Arrivé à Madagascar','Récupéré')
 and exists(select 1 from wsn_private.mail_accounts a where a.owner=new.user_id
            and (a.tier<>'standard' or new.data->>'status'='Arrivé à Madagascar')) then
   insert into wsn_private.mail_changes(parcel,status) values(new.id,new.data->>'status');
 end if;
 return new;
end $$;
create trigger wsn_mail_status after insert or update of data on public.parcels
 for each row execute function wsn_private.mail_status();

-- Seul le planificateur SQL peut émettre un ticket. Une seule utilisation pendant cinq minutes.
create function public.wsn_mail_start(token uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 delete from wsn_private.mail_tickets where ticket=token and issued>now()-interval '5 minutes';
 if not found then return false; end if;
 delete from wsn_private.mail_changes where recorded<now()-interval '2 days';
 delete from wsn_private.mail_receipts where reserved<now()-interval '90 days';
 return true;
end $$;

-- Les comptes peu ou pas traités passent en premier. Pas de données client, de prix ou de tracking.
create function public.wsn_mail_batch() returns setof jsonb language sql security definer set search_path='' as $$
 with candidates as materialized (
   select a.* from wsn_private.mail_accounts a left join wsn_private.mail_scans s using(owner)
   where (s.checked is null or s.checked<now()-interval '12 minutes')
   and (a.expires<=now()+interval '8 days' or exists(
     select 1 from public.parcels p where p.user_id=a.owner and (
       p.data->>'status' not in ('À acheter','Récupéré')
       or exists(select 1 from wsn_private.mail_changes c where c.parcel=p.id))))
   order by s.checked nulls first,a.owner limit 10
 ), touched as (
   insert into wsn_private.mail_scans(owner,checked) select owner,now() from candidates
   on conflict(owner) do update set checked=excluded.checked returning owner
 )
 select to_jsonb(a)||jsonb_build_object(
   'parcels',coalesce((select jsonb_agg(jsonb_build_object(
     'id',p.id,'name',left(p.data->>'name',80),'status',p.data->>'status','modeId',p.data->>'modeId',
     'paidAt',p.data->>'paidAt','warehouseAt',p.data->>'warehouseAt','departedAt',p.data->>'departedAt','receivedAt',p.data->>'receivedAt'))
    from public.parcels p where p.user_id=a.owner and p.data->>'status'<>'À acheter'
    and (p.data->>'status'<>'Récupéré' or exists(select 1 from wsn_private.mail_changes c where c.parcel=p.id))),'[]'::jsonb),
   'changes',coalesce((select jsonb_agg(jsonb_build_object('id',c.id::text,'parcel',c.parcel,'status',c.status) order by c.id)
    from wsn_private.mail_changes c join public.parcels p on p.id=c.parcel where p.user_id=a.owner),'[]'::jsonb))
 from candidates a join touched using(owner)
$$;

-- Réservation atomique et nouvelle vérification du destinataire, de la formule et du consentement.
create function public.wsn_mail_claim(account_id uuid, recipient text, expected_tier text, expected_expiry timestamptz, batch_id uuid, event_keys text[])
returns setof text language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from wsn_private.mail_accounts a where a.owner=account_id and a.email=recipient
    and a.tier=expected_tier and a.expires is not distinct from expected_expiry) then return; end if;
 return query
 with todo as (
  select k from unnest(event_keys) with ordinality as input(k,n)
  where not exists(select 1 from wsn_private.mail_receipts r where r.owner=account_id and r.event_key=k
    and (r.sent is not null or r.reserved>now()-interval '10 minutes'))
    and (k like 'plan:%' or exists(select 1 from public.parcels p where p.user_id=account_id
      and p.id::text=split_part(k,':',1) and (p.data->>'status'<>'Récupéré' or k like '%:status:%')))
  order by n limit 20
 )
 insert into wsn_private.mail_receipts as r(owner,event_key,lease)
 select account_id,k,batch_id from todo
 on conflict(owner,event_key) do update set lease=excluded.lease,reserved=now()
 where r.sent is null and r.reserved<=now()-interval '10 minutes'
 returning r.event_key;
end $$;
create function public.wsn_mail_done(batch_id uuid) returns void language sql security definer set search_path='' as $$
 update wsn_private.mail_receipts set sent=now() where lease=batch_id and sent is null
$$;

revoke all on wsn_private.mail_changes,wsn_private.mail_accounts,wsn_private.mail_tickets,
 wsn_private.mail_scans,wsn_private.mail_receipts from public,anon,authenticated;
revoke all on function wsn_private.mail_status(),public.wsn_mail_start(uuid),public.wsn_mail_batch(),
 public.wsn_mail_claim(uuid,text,text,timestamptz,uuid,text[]),public.wsn_mail_done(uuid) from public,anon,authenticated;
grant execute on function public.wsn_mail_start(uuid),public.wsn_mail_batch(),
 public.wsn_mail_claim(uuid,text,text,timestamptz,uuid,text[]),public.wsn_mail_done(uuid) to service_role;
commit;
