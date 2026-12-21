-- Dernière étape : activer uniquement une fois le serveur et l’alias Gmail prêts.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;
create or replace function wsn_private.mail_tick() returns void
 language plpgsql security definer set search_path='' as $$
declare nonce uuid;
begin
 delete from wsn_private.mail_tickets where issued<now()-interval '5 minutes';
 insert into wsn_private.mail_tickets default values returning ticket into nonce;
 perform net.http_post(
   url:='https://www.woosensi.com/api/notifications',
   headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||nonce::text),
   body:='{}'::jsonb,timeout_milliseconds:=55000);
end $$;
revoke all on function wsn_private.mail_tick() from public,anon,authenticated;
select cron.schedule('woosensi-mail','*/15 * * * *','select wsn_private.mail_tick()');
commit;
