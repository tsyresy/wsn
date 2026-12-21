-- À appliquer une fois après subscriptions.sql. Conserve les compteurs en cours.
begin;
create table wsn_private.estimates (
  owner_id uuid references auth.users on delete cascade,
  request_id uuid,
  parcel_id uuid not null,
  inputs jsonb not null,
  result jsonb not null,
  used boolean not null default false,
  issued_at timestamptz not null default now(),
  primary key(owner_id,request_id)
);
create table wsn_private.corrections (
  parcel_id uuid references public.parcels on delete cascade,
  category text,
  changed_at timestamptz not null,
  primary key(parcel_id,category)
);
revoke all on wsn_private.estimates,wsn_private.corrections from public,anon,authenticated;

create function wsn_private.cost_inputs(d jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('priceRmb',d->'priceRmb','exchangeRate',d->'exchangeRate',
    'chinaFees',d->'chinaFees','otherFees',d->'otherFees','modeId',d->'modeId',
    'measure',d->'measure','salePrice',d->'salePrice')
$$;

create function public.wsn_estimate(request_id uuid, parcel_id uuid, inputs jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  p wsn_private.profiles;
  receipt wsn_private.estimates;
  cfg jsonb;
  rate numeric; purchase numeric; transport numeric; buffer numeric; total numeric;
  answer jsonb;
begin
  select * into strict p from wsn_private.profiles where id=auth.uid() for update;
  if p.suspended then raise exception 'Compte suspendu'; end if;
  select * into receipt from wsn_private.estimates e where e.owner_id=p.id and e.request_id=$1;
  if found then
    if receipt.inputs is distinct from inputs or receipt.parcel_id is distinct from parcel_id then
      raise exception 'Cette demande correspond à une autre estimation.';
    end if;
    return receipt.result;
  end if;
  if request_id is null or parcel_id is null or inputs is distinct from wsn_private.cost_inputs(inputs)
     or jsonb_typeof(inputs->'modeId') <> 'string'
     or exists (select from jsonb_each(inputs) where key <> 'modeId'
          and not (key='salePrice' and value='null') and
          (jsonb_typeof(value)<>'number' or value::text::numeric<0))
     or (inputs->>'measure')::numeric<=0 or (inputs->>'exchangeRate')::numeric<=0
     or (inputs->>'modeId'='sea-small' and (inputs->>'measure')::numeric>=0.25)
  then raise exception 'Vérifie les montants et la mesure.'; end if;
  select data into cfg from public.user_settings where user_id=p.id;
  if cfg is null then
    rate:=case inputs->>'modeId' when 'sea' then 1843000 when 'sea-small' then 2085500
      when 'air' then 77000 when 'air-sensitive' then 85000 when 'air-express' then 87500 when 'air-battery' then 130000 end;
  else
    select (m->>'rate')::numeric into rate from jsonb_array_elements(cfg->'modes') m where m->>'id'=inputs->>'modeId';
  end if;
  if rate is null or rate<=0 then raise exception 'Mode de transport invalide'; end if;
  purchase:=(inputs->>'priceRmb')::numeric*(inputs->>'exchangeRate')::numeric;
  transport:=(inputs->>'measure')::numeric*rate;
  buffer:=transport*coalesce((cfg->>'bufferPercent')::numeric,0.2)/100;
  total:=purchase+transport+buffer+(inputs->>'chinaFees')::numeric+(inputs->>'otherFees')::numeric;
  answer:=jsonb_build_object('purchase',purchase,'transport',transport,'buffer',buffer,'total',total,
    'suggested',ceil(total*(1+greatest(50,(cfg->>'profitPercent')::numeric)/100)),
    'profit',(inputs->>'salePrice')::numeric-total);
  p:=wsn_private.current_profile(p);
  if p.role<>'admin' then
    if p.simulations >= (wsn_private.summary(p)->>'simulation_limit')::int then raise exception 'Quota de simulations atteint'; end if;
    update wsn_private.profiles set cycle=p.cycle,plan=p.plan,expires_at=p.expires_at,
      parcels=p.parcels,simulations=p.simulations+1,test_access=p.test_access where id=p.id;
  end if;
  insert into wsn_private.estimates(owner_id,request_id,parcel_id,inputs,result) values(p.id,$1,$2,$3,answer);
  return answer;
end $$;

-- Le déclencheur AFTER existant continue à compter les nouveaux suivis et conversions.
create or replace function wsn_private.count_usage() returns trigger language plpgsql security definer set search_path='' as $$
declare
  p wsn_private.profiles;
  sim boolean:=new.data->>'status'='À acheter';
  changes text[]:='{}';
  kind text;
begin
  if sim is null then raise exception 'Statut requis'; end if;
  if tg_op='UPDATE' and (old.user_id<>new.user_id or old.id<>new.id) then raise exception 'Identifiant immuable'; end if;
  select * into strict p from wsn_private.profiles where id=new.user_id for update;
  if p.suspended then raise exception 'Compte suspendu'; end if;
  if tg_op='UPDATE' and old.data->>'status' is distinct from 'À acheter' then
    if sim then raise exception 'Impossible de reconvertir un colis en simulation'; end if;
    if coalesce(trim(old.data->>'orderReference'),'')<>'' and old.data->>'orderReference' is distinct from new.data->>'orderReference'
      then raise exception 'Référence de commande verrouillée'; end if;
    if p.role='admin' then return new; end if;
    if (wsn_private.cost_inputs(old.data)-'measure'-'modeId'-'salePrice') is distinct from
       (wsn_private.cost_inputs(new.data)-'measure'-'modeId'-'salePrice') then changes:=array_append(changes,'achat'); end if;
    if (old.data->'measure',old.data->'modeId') is distinct from (new.data->'measure',new.data->'modeId')
      then changes:=array_append(changes,'transport'); end if;
    foreach kind in array changes loop
      insert into wsn_private.corrections as c values(new.id,kind,now())
        on conflict(parcel_id,category) do update set changed_at=now()
        where c.changed_at<=now()-interval '10 minutes';
      if not found then raise exception 'Correction % déjà enregistrée. Attends 10 minutes entre deux corrections du même type.',kind; end if;
    end loop;
    return new;
  end if;
  if sim then
    if tg_op='UPDATE' and wsn_private.cost_inputs(old.data)=wsn_private.cost_inputs(new.data) then return new; end if;
    if p.role='admin' then return new; end if;
    update wsn_private.estimates set used=true where owner_id=p.id and parcel_id=new.id
      and request_id=(new.data->>'estimateId')::uuid and not used and inputs=wsn_private.cost_inputs(new.data);
    if not found then raise exception 'Visualise cette simulation avant de l’enregistrer.'; end if;
    return new;
  end if;
  if nullif(trim(new.data->>'orderReference'),'') is null then raise exception 'Référence de commande requise'; end if;
  if p.role='admin' then return new; end if;
  p:=wsn_private.current_profile(p);
  if p.parcels >= (wsn_private.summary(p)->>'parcel_limit')::int then raise exception 'Quota de colis atteint'; end if;
  update wsn_private.profiles set cycle=p.cycle,plan=p.plan,expires_at=p.expires_at,
    parcels=p.parcels+1,simulations=p.simulations,test_access=p.test_access where id=p.id;
  return new;
end $$;
revoke all on function wsn_private.cost_inputs(jsonb), public.wsn_estimate(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wsn_estimate(uuid,uuid,jsonb) to authenticated;
commit;
