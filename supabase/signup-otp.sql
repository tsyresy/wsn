begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.signup_challenges (
  email_hash bytea primary key,
  challenge uuid not null,
  proof bytea not null,
  issued timestamptz not null,
  attempts integer not null default 0
);
create table if not exists public.signup_limits (
  bucket bytea primary key,
  started timestamptz not null,
  sends integer not null
);
alter table public.signup_challenges enable row level security;
alter table public.signup_limits enable row level security;
revoke all on public.signup_challenges, public.signup_limits from public, anon, authenticated;

create or replace function public.issue_signup_otp(mail text, client_ip text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  address_key bytea := sha256(convert_to(mail,'UTF8'));
  token uuid := gen_random_uuid();
  secret text := '';
  entropy bytea := extensions.gen_random_bytes(6);
  instant timestamptz := clock_timestamp();
  scope text;
begin
  delete from public.signup_limits where started <= instant - interval '1 hour';
  delete from public.signup_challenges where issued <= instant - interval '10 minutes';
  foreach scope in array array['ip:'||client_ip,'mail:'||mail] loop
    insert into public.signup_limits as limits values (sha256(convert_to(scope,'UTF8')),instant,1)
    on conflict (bucket) do update set sends=limits.sends+1
      where limits.sends < case when left(scope,3)='ip:' then 20 else 5 end;
    if not found then return null; end if;
  end loop;
  for pos in 0..5 loop
    secret := secret || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',1+get_byte(entropy,pos)%32,1);
  end loop;
  insert into public.signup_challenges as current_code values
    (address_key,token,sha256(convert_to(token::text||secret,'UTF8')),instant,0)
  on conflict (email_hash) do update set challenge=token,proof=excluded.proof,issued=instant,attempts=0
    where current_code.issued <= instant - interval '30 seconds';
  if not found then return null; end if;
  return jsonb_build_object('challenge',token,'code',secret);
end $$;

create or replace function public.consume_signup_otp(mail text, token uuid, answer text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  accepted boolean;
begin
  update public.signup_challenges
    set attempts=attempts+1
    where email_hash=sha256(convert_to(mail,'UTF8')) and challenge=token
      and issued > clock_timestamp()-interval '10 minutes' and attempts<5
    returning proof=sha256(convert_to(token::text||answer,'UTF8')) into accepted;
  if accepted then delete from public.signup_challenges where challenge=token; end if;
  return coalesce(accepted,false);
end $$;
revoke all on function public.issue_signup_otp(text,text), public.consume_signup_otp(text,uuid,text) from public, anon, authenticated;
grant execute on function public.issue_signup_otp(text,text), public.consume_signup_otp(text,uuid,text) to service_role;
commit;
