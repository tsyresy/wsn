-- Exécuter une fois dans l'éditeur SQL d'un projet Supabase neuf.
-- Chaque compte dispose de ses colis et de ses paramètres privés.
begin;
create table public.parcels (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint parcel_name_present check (length(trim(data->>'name')) > 0),
  constraint parcel_id_matches check ((data->>'id')::uuid = id)
);
create index parcels_user_created_idx on public.parcels(user_id, created_at desc);
create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  constraint profit_minimum check ((data->>'profitPercent')::numeric >= 50),
  constraint positive_exchange check ((data->>'exchangeRate')::numeric > 0),
  constraint nonnegative_buffer check ((data->>'bufferPercent')::numeric >= 0)
);
alter table public.parcels enable row level security;
alter table public.user_settings enable row level security;
revoke all on public.parcels, public.user_settings from anon;
grant select, insert, update, delete on public.parcels, public.user_settings to authenticated;
create policy "Users read their parcels" on public.parcels for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their parcels" on public.parcels for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their parcels" on public.parcels for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their parcels" on public.parcels for delete to authenticated using ((select auth.uid()) = user_id);
create policy "Users read their settings" on public.user_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their settings" on public.user_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their settings" on public.user_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their settings" on public.user_settings for delete to authenticated using ((select auth.uid()) = user_id);
create function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger parcels_updated_at before update on public.parcels for each row execute function public.set_updated_at();
create trigger settings_updated_at before update on public.user_settings for each row execute function public.set_updated_at();
commit;
