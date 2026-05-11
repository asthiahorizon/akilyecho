-- ════════════════════════════════════════════════════════════════
-- AKILY ECHO · Migration v2 — Run in Supabase SQL editor
-- Adds: point images + visitor analytics events
-- ════════════════════════════════════════════════════════════════

-- 1) Image per point (global, language-agnostic)
alter table public.project_points add column if not exists image_url text default '';

-- 2) Analytics events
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

-- 3) RLS for events
alter table public.project_events enable row level security;

drop policy if exists "events_anon_insert" on public.project_events;
drop policy if exists "events_owner_select" on public.project_events;

create policy "events_anon_insert" on public.project_events
  for insert to anon, authenticated
  with check (true);

create policy "events_owner_select" on public.project_events
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));

-- Done. New features unlocked:
--   · Image on each point bubble (free + pro)
--   · Visitor analytics page (free + pro)
--   · AI TTS audio generation (pro only — handled server-side via Akily Echo backend)
