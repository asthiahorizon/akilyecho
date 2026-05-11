-- ════════════════════════════════════════════════════════════════
-- AURALIA · Supabase schema migration
-- Run this ONCE in Supabase Dashboard → SQL Editor → New query
-- ════════════════════════════════════════════════════════════════

-- ── Tables ────────────────────────────────────────────────────────

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  name text,
  plan text default 'free' check (plan in ('free', 'premium')),
  created_at timestamptz default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  slug text unique not null,
  name text not null,
  description text default '',
  cover_image text default '',
  ambiance_audio text default '',
  languages text[] default array['fr'],
  translations jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists projects_user_id_idx on public.projects(user_id);
create index if not exists projects_slug_idx on public.projects(slug);

create table if not exists public.project_points (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects on delete cascade not null,
  latitude double precision not null,
  longitude double precision not null,
  trigger_radius int default 25,
  point_order int default 0,
  image_url text default '',
  translations jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create index if not exists points_project_id_idx on public.project_points(project_id);

-- Add image_url column if missing (idempotent migration)
alter table public.project_points add column if not exists image_url text default '';

-- ── Analytics events table ───────────────────────────────────────

create table if not exists public.project_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects on delete cascade not null,
  point_id uuid references public.project_points on delete cascade,
  event_type text not null check (event_type in ('view', 'listen')),
  user_agent text default '',
  created_at timestamptz default now()
);

create index if not exists events_project_id_idx on public.project_events(project_id);
create index if not exists events_created_at_idx on public.project_events(created_at);

-- ── Auto profile creation + guillaume premium ────────────────────

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, plan)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    case when lower(new.email) = 'guillaume.david@icloud.com' then 'premium' else 'free' end
  )
  on conflict (id) do update
    set email = excluded.email,
        plan = case when lower(excluded.email) = 'guillaume.david@icloud.com' then 'premium' else profiles.plan end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Auto-update timestamp on projects ────────────────────────────

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch
  before update on public.projects
  for each row execute function public.touch_updated_at();

-- ── Row Level Security ───────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_points enable row level security;
alter table public.project_events enable row level security;

-- profiles : user can read/update own
drop policy if exists "profiles_self_select" on public.profiles;
drop policy if exists "profiles_self_update" on public.profiles;
create policy "profiles_self_select" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles_self_update" on public.profiles
  for update to authenticated using (auth.uid() = id);

-- projects : owner CRUD, public read
drop policy if exists "projects_owner_all" on public.projects;
drop policy if exists "projects_public_select" on public.projects;
create policy "projects_owner_all" on public.projects
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "projects_public_select" on public.projects
  for select to anon, authenticated
  using (true);

-- points : owner CRUD via project, public read
drop policy if exists "points_owner_all" on public.project_points;
drop policy if exists "points_public_select" on public.project_points;
create policy "points_owner_all" on public.project_points
  for all to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "points_public_select" on public.project_points
  for select to anon, authenticated
  using (true);

-- events : anyone can insert (visitor tracking), owner can read project events
drop policy if exists "events_anon_insert" on public.project_events;
drop policy if exists "events_owner_select" on public.project_events;
create policy "events_anon_insert" on public.project_events
  for insert to anon, authenticated
  with check (true);
create policy "events_owner_select" on public.project_events
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));

-- ── Storage bucket ───────────────────────────────────────────────

insert into storage.buckets (id, name, public)
values ('auralia', 'auralia', true)
on conflict (id) do update set public = true;

-- Storage policies (path: {user_id}/{type}/{file})
drop policy if exists "auralia_public_read" on storage.objects;
drop policy if exists "auralia_user_insert" on storage.objects;
drop policy if exists "auralia_user_update" on storage.objects;
drop policy if exists "auralia_user_delete" on storage.objects;

create policy "auralia_public_read" on storage.objects
  for select using (bucket_id = 'auralia');

create policy "auralia_user_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'auralia' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "auralia_user_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'auralia' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "auralia_user_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'auralia' and (storage.foldername(name))[1] = auth.uid()::text);

-- ── Backfill: ensure guillaume premium if already exists ─────────

update public.profiles set plan = 'premium'
where lower(email) = 'guillaume.david@icloud.com';

-- Done.
