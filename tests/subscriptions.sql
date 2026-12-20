-- Base PostgreSQL locale de test uniquement, avec auth.uid() simulé via test.uid.
begin;
insert into auth.users(email) values('user@example.test') returning id as uid \gset
insert into auth.users(email) values('admin@example.test') returning id as aid \gset
update wsn_private.profiles set role='admin' where id=:'aid';
select set_config('test.uid',:'uid',true);
set local role authenticated;
do $$
declare pid uuid:=gen_random_uuid(); x uuid;
begin
  assert public.my_subscription()->>'plan'='free';
  begin perform public.wsn_users(); raise exception 'Admin non protégé'; exception when insufficient_privilege then null;end;
  begin perform public.wsn_manage(auth.uid(),'pro');raise exception 'Promotion possible';exception when insufficient_privilege then null;end;
  begin perform public.wsn_settle('test','txn'); raise exception 'Paiement non protégé';exception when insufficient_privilege then null;end;
  begin perform * from public.om_orders;raise exception 'Jetons accessibles';exception when insufficient_privilege then null;end;
  for n in 1..10 loop
    x:=gen_random_uuid();
    insert into public.parcels(id,user_id,data) values(x,auth.uid(),jsonb_build_object('id',x,'name','simulation','status','À acheter'));
  end loop;
  update public.parcels set data=data||'{"status":"Payé"}' where id=x;
  insert into public.parcels(id,user_id,data) values(x,auth.uid(),jsonb_build_object('id',x,'name','modifié','status','Payé'))
    on conflict(id) do update set data=excluded.data;
  assert public.my_subscription()->>'parcels'='1';
  delete from public.parcels;
  for n in 1..9 loop
    x:=gen_random_uuid();
    insert into public.parcels(id,user_id,data) values(x,auth.uid(),jsonb_build_object('id',x,'name','colis','status','Payé'));
  end loop;
  begin insert into public.parcels(id,user_id,data) values(pid,auth.uid(),jsonb_build_object('id',pid,'name','test','status','À acheter'));
    raise exception 'Simulation en trop'; exception when others then assert sqlerrm='Quota de simulations atteint',sqlerrm;end;
  begin insert into public.parcels(id,user_id,data) values(pid,auth.uid(),jsonb_build_object('id',pid,'name','test','status','Payé'));
    raise exception 'Colis en trop';exception when others then assert sqlerrm='Quota de colis atteint',sqlerrm;end;
end $$;
reset role;
insert into public.om_orders(id,user_id,plan,amount,sandbox,pay_token) values('test',:'uid','standard',10000,true,'fake'),('test2',:'uid','standard',10000,true,'fake2');
set local role service_role;
select public.wsn_settle('test','txn');
select public.wsn_settle('test','txn');
reset role;
do $$ begin
 assert (public.my_subscription()->>'expires_at')::timestamptz=now()+interval '720 hours';
 assert public.my_subscription()->>'simulation_limit'='90';
 assert public.my_subscription()->>'parcel_limit'='60';
 perform public.wsn_settle('test2','txn2');
 assert (public.my_subscription()->>'expires_at')::timestamptz=now()+interval '1440 hours';
end $$;
update wsn_private.profiles set expires_at=now()-interval '1 hour',parcels=40 where id=:'uid';
do $$ begin
 assert public.my_subscription()->>'plan'='free';
 assert public.my_subscription()->>'parcels'='0';
end $$;
select set_config('test.uid',:'aid',true);
set local role authenticated;
select public.wsn_manage(:'uid','pro');
select public.wsn_manage(:'uid','suspend');
do $$ begin
 assert (select count(*) from public.wsn_users())>=2;
 assert (select count(*) from public.parcels)=0;
end $$;
select set_config('test.uid',:'uid',true);
do $$ begin
 assert not public.wsn_active();
 assert (select count(*) from public.parcels)=0;
 assert public.my_subscription()->>'parcel_limit'='300';
 assert public.my_subscription()->>'simulation_limit'='500';
end $$;
rollback;
