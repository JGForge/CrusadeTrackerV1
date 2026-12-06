-- Armageddon Crusade Tracker v2.6 additive patch
-- Run in Supabase SQL Editor if schema_v2 is already applied and you want
-- a global phase / Final Conflict flag (optional but recommended).

create table if not exists public.campaign_state (
  id integer primary key default 1 check (id = 1),
  campaign_name text not null default 'Armageddon Crusade — 11th Edition',
  current_phase integer not null default 1 check (current_phase between 1 and 4),
  final_conflict_active boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.campaign_state (id, campaign_name, current_phase, final_conflict_active)
values (1, 'Armageddon Crusade — 11th Edition', 1, false)
on conflict (id) do nothing;

alter table public.campaign_state enable row level security;

drop policy if exists "Read campaign_state" on public.campaign_state;
create policy "Read campaign_state" on public.campaign_state for select using (true);

drop policy if exists "Admin write campaign_state" on public.campaign_state;
create policy "Admin write campaign_state" on public.campaign_state
  for all using (public.is_admin());
