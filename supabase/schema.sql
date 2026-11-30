-- Folio.ci — schéma Supabase.
-- À coller une fois dans Supabase → SQL Editor → New query → Run.
-- Le script peut être relancé sans erreur.

-- ---------- Table des portfolios (un par compte) ----------
create table if not exists public.portfolios (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references auth.users (id) on delete cascade,
  slug        text not null unique,
  style       text not null default 'nuit',
  data        jsonb not null default '{}'::jsonb,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  constraint slug_not_reserved check (slug not in ('app','admin','api','www','login','p','index','aide','help','folio','js','css','img','assets','supabase','compte','tarifs')),
  constraint style_known check (style in ('nuit','minimal','editorial','neon','nature','custom')),
  constraint data_size check (octet_length(data::text) < 200000)
);

-- Mise à jour d'une base existante : autorise le style personnalisé (« Mon style »).
alter table public.portfolios drop constraint if exists style_known;
alter table public.portfolios add constraint style_known check (style in ('nuit','minimal','editorial','neon','nature','custom'));

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

drop trigger if exists portfolios_touch on public.portfolios;
create trigger portfolios_touch before update on public.portfolios
  for each row execute function public.touch_updated_at();

-- ---------- Règles d'accès (RLS) ----------
alter table public.portfolios enable row level security;

-- Droits de base sur la table : les nouveaux projets Supabase ne les donnent plus automatiquement.
-- Les règles RLS ci-dessous limitent ensuite chaque ligne (lecture : publiés ou le sien ; écriture : le sien).
grant usage on schema public to anon, authenticated;
grant select on public.portfolios to anon, authenticated;
grant insert, update, delete on public.portfolios to authenticated;

drop policy if exists "lecture publique ou propriétaire" on public.portfolios;
create policy "lecture publique ou propriétaire" on public.portfolios
  for select using (published or auth.uid() = user_id);

drop policy if exists "création par le propriétaire" on public.portfolios;
create policy "création par le propriétaire" on public.portfolios
  for insert with check (auth.uid() = user_id);

drop policy if exists "modification par le propriétaire" on public.portfolios;
create policy "modification par le propriétaire" on public.portfolios
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "suppression par le propriétaire" on public.portfolios;
create policy "suppression par le propriétaire" on public.portfolios
  for delete using (auth.uid() = user_id);

-- Vérifie si une adresse est libre (y compris parmi les portfolios non publiés),
-- sans révéler les portfolios non publiés eux-mêmes.
create or replace function public.slug_available(wanted text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.portfolios
    where slug = lower(wanted) and user_id is distinct from auth.uid()
  );
$$;
revoke all on function public.slug_available(text) from public;
grant execute on function public.slug_available(text) to anon, authenticated;

-- ---------- Photos (stockage public, 5 Mo max, dossier par compte) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos : ajout dans son dossier" on storage.objects;
create policy "photos : ajout dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos : modification dans son dossier" on storage.objects;
create policy "photos : modification dans son dossier" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos : suppression dans son dossier" on storage.objects;
create policy "photos : suppression dans son dossier" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
