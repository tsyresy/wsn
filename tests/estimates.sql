-- Base de test uniquement (auth.users simulé et auth.uid() basé sur test.uid).
begin;
insert into auth.users(id) values ('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
set local role authenticated;
set local test.uid='10000000-0000-0000-0000-000000000001';
do $$
declare
 q uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid();
 costs jsonb:='{"modeId":"air","measure":2,"priceRmb":30,"chinaFees":100,"exchangeRate":750,"otherFees":0,"salePrice":null}';
 d jsonb:=costs||jsonb_build_object('id',pid,'name','Test','estimateId',q,'status','À acheter');
 result jsonb;
begin
 result:=public.wsn_estimate(q,pid,costs);
 assert (result->>'total')::numeric=176908;
 assert (result->>'suggested')::numeric=265362;
 assert result=public.wsn_estimate(q,pid,costs);
 assert (my_subscription()->>'simulations')::int=1;
 begin
   perform public.wsn_estimate(gen_random_uuid(),pid,costs||'{"measure":null}');
   raise exception 'invalid accepted';
 exception when others then assert sqlerrm like 'Vérifie%'; end;
 begin
   insert into parcels(id,user_id,data) values(pid,auth.uid(),d||'{"priceRmb":33}');
   raise exception 'changed costs accepted';
 exception when others then assert sqlerrm like 'Visualise%'; end;
 insert into parcels(id,user_id,data) values(pid,auth.uid(),d);
 update parcels set data=data||'{"name":"Test 2"}' where id=pid;
 assert (my_subscription()->>'simulations')::int=1;
 delete from parcels where id=pid;
 begin
   insert into parcels(id,user_id,data) values(pid,auth.uid(),d);
   raise exception 'replay';
 exception when others then assert sqlerrm like 'Visualise%'; end;
 for i in 2..10 loop
   q:=gen_random_uuid();
   perform public.wsn_estimate(q,pid,costs);
 end loop;
 begin
   perform public.wsn_estimate(gen_random_uuid(),pid,costs);
   raise exception 'over limit';
 exception when others then assert sqlerrm like 'Quota%'; end;
 insert into parcels(id,user_id,data) values(pid,auth.uid(),d||jsonb_build_object('estimateId',q));
 update parcels set data=data||'{"status":"Payé","orderReference":"Exemple"}' where id=pid;
 assert (my_subscription()->>'parcels')::int=1;
 update parcels set data=data||'{"priceRmb":52}' where id=pid;
 update parcels set data=data||'{"measure":3}' where id=pid;
 update parcels set data=data||'{"tracking":"T"}' where id=pid;
 begin
   update parcels set data=data||'{"priceRmb":99}' where id=pid;
   raise exception 'rapid changes';
 exception when others then assert sqlerrm like 'Correction%'; end;
 begin
   update parcels set data=data||'{"orderReference":"Y"}' where id=pid;
   raise exception 'changed reference';
 exception when others then assert sqlerrm like 'Référence%'; end;
 assert (my_subscription()->>'parcels')::int=1;
 assert (my_subscription()->>'simulations')::int=10;
end $$;
set local test.uid='10000000-0000-0000-0000-000000000002';
do $$
declare pid uuid; d jsonb;
begin
 assert not exists(select from parcels);
 assert (my_subscription()->>'simulations')::int=0;
 for i in 1..10 loop
   pid:=gen_random_uuid();
   d:=jsonb_build_object('name','Exemple','id',pid,'status','Payé','orderReference',i);
   insert into parcels(id,user_id,data) values(pid,auth.uid(),d);
   delete from parcels where id=pid;
 end loop;
 assert (my_subscription()->>'parcels')::int=10;
 begin
   insert into parcels(id,user_id,data) values(pid,auth.uid(),d);
   raise exception 'over limit';
 exception when others then assert sqlerrm like 'Quota de colis%'; end;
end $$;
reset role;
update wsn_private.profiles set role='admin' where id=auth.uid();
set local role authenticated;
do $$
declare
 costs jsonb:='{"modeId":"air","measure":2,"priceRmb":30,"chinaFees":100,"exchangeRate":750,"otherFees":0,"salePrice":null}';
begin
 perform public.wsn_estimate(gen_random_uuid(),gen_random_uuid(),costs);
 assert (my_subscription()->>'simulations')::int=0;
end $$;
reset role;
update wsn_private.profiles set suspended=true where id=auth.uid();
set local role authenticated;
do $$
begin
 perform public.wsn_estimate(gen_random_uuid(),gen_random_uuid(),'{}');
 raise exception 'suspended account accepted';
exception when others then assert sqlerrm like 'Compte suspendu%'; end $$;
rollback;
