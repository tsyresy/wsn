begin;
create table if not exists public.om_support_orders (
  id text primary key check (id ~ '^[a-f0-9]{24}$'),
  amount integer not null default 5000 check (amount=5000),
  sandbox boolean not null,
  fingerprint text check (fingerprint ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  checked_at timestamptz not null default '-infinity',
  pay_token text,
  notif_token text unique,
  txn text,
  paid_at timestamptz,
  unique (sandbox,txn),
  check ((paid_at is null) = (txn is null))
);
create index if not exists om_support_recent on public.om_support_orders(fingerprint,created_at);
alter table public.om_support_orders enable row level security;
revoke all on public.om_support_orders from public, anon, authenticated;
grant select,insert,update,delete on public.om_support_orders to service_role;

create or replace function public.wsn_reserve_support(order_ref text,ip_hash text,test_mode boolean)
returns boolean language plpgsql set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(ip_hash,0));
  if (select count(*) from public.om_support_orders
      where fingerprint=ip_hash and created_at>now()-interval '1 minute')>=4 then
    return false;
  end if;
  update public.om_support_orders set fingerprint=null
    where fingerprint is not null and created_at<now()-interval '1 day';
  delete from public.om_support_orders where paid_at is null and created_at<now()-interval '30 days';
  insert into public.om_support_orders(id,fingerprint,sandbox) values(order_ref,ip_hash,test_mode);
  return true;
end $$;
revoke all on function public.wsn_reserve_support(text,text,boolean) from public,anon,authenticated;
grant execute on function public.wsn_reserve_support(text,text,boolean) to service_role;
commit;
