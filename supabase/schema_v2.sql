-- Armageddon Crusade Tracker v2.5 Migration & Schema
-- Safe for existing CrusadeTrackerv1 tables using either user_id or owner_id

create extension if not exists "uuid-ossp";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_username text,
  discord_id text unique,
  avatar_url text,
  alliance text default 'Gatebreakers',
  is_admin boolean default false,
  created_at timestamptz default now()
);

alter table public.profiles add column if not exists discord_username text;
alter table public.profiles add column if not exists discord_id text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists alliance text default 'Gatebreakers';
alter table public.profiles add column if not exists is_admin boolean default false;

create table if not exists public.crusade_forces (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  faction text not null,
  subfaction text,
  alliance text not null check (alliance in ('Gatebreakers', 'Marauders', 'Desecrators')),
  detachments text[] default '{}',
  detachment_points int default 0,
  supply_limit int default 1000,
  rp_bank int default 5,
  wins int default 0,
  losses int default 0,
  battles_played int default 0,
  faction_notes text,
  created_at timestamptz default now()
);

alter table public.crusade_forces add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.crusade_forces add column if not exists owner_id uuid references auth.users(id) on delete cascade;
alter table public.crusade_forces add column if not exists name text;
alter table public.crusade_forces add column if not exists subfaction text;
alter table public.crusade_forces add column if not exists detachments text[] default '{}';
alter table public.crusade_forces add column if not exists detachment_points int default 0;
alter table public.crusade_forces add column if not exists supply_limit int default 1000;
alter table public.crusade_forces add column if not exists rp_bank int default 5;
alter table public.crusade_forces add column if not exists wins int default 0;
alter table public.crusade_forces add column if not exists losses int default 0;
alter table public.crusade_forces add column if not exists battles_played int default 0;
alter table public.crusade_forces add column if not exists faction_notes text;

create or replace function public.sync_force_owner_cols()
returns trigger
language plpgsql
as $$
begin
  if new.user_id is null and new.owner_id is not null then
    new.user_id := new.owner_id;
  elsif new.owner_id is null and new.user_id is not null then
    new.owner_id := new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_force_owner_cols on public.crusade_forces;
create trigger trg_sync_force_owner_cols
before insert or update on public.crusade_forces
for each row execute function public.sync_force_owner_cols();

update public.crusade_forces
set user_id = coalesce(user_id, owner_id),
    owner_id = coalesce(owner_id, user_id);

create table if not exists public.crusade_units (
  id uuid primary key default uuid_generate_v4(),
  force_id uuid not null references public.crusade_forces(id) on delete cascade,
  name text not null,
  unit_type text default 'Infantry',
  faction_keywords text[] default '{}',
  points int default 0,
  xp int default 0,
  rank text default 'Battle-ready',
  crusade_points int default 0,
  kills int default 0,
  battles_survived int default 0,
  is_warlord boolean default false,
  is_epic_hero boolean default false,
  is_titanic boolean default false,
  is_unbound_adversary boolean default false,
  battle_honours jsonb default '[]'::jsonb,
  battle_scars jsonb default '[]'::jsonb,
  relics jsonb default '[]'::jsonb,
  equipment_notes text,
  created_at timestamptz default now()
);

create table if not exists public.campaign_tiles (
  id text primary key,
  name text not null,
  controlling_alliance text check (controlling_alliance in ('Gatebreakers', 'Marauders', 'Desecrators', null)),
  effect_text text not null,
  updated_at timestamptz default now()
);

insert into public.campaign_tiles (id, name, controlling_alliance, effect_text) values
('munitorium', 'Munitorium', 'Gatebreakers', 'Controlling Alliance uses Rearm and Resupply for 0 RP.'),
('comms_center', 'Comms Center', 'Marauders', 'Controlling Alliance gains +1 extra RP every 2 battles.'),
('launch_tower', 'Launch Tower', 'Desecrators', 'Challenge non-Hive/non-Named tiles without adjacency. Loss auto-fails destroyed Attacker Out of Action tests & forces surviving Attacker units to test.'),
('crash_landing', 'Crash Landing', 'Gatebreakers', 'Controlling Alliance unit ranking up in a Crash Landing battle also gains a Relic (Phase 2 max 2/player, Phase 3 max 1/player).')
on conflict (id) do nothing;

create table if not exists public.hellscape_rules (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  description text not null,
  phase_min int default 1,
  created_at timestamptz default now()
);

create table if not exists public.missions (
  id uuid primary key default uuid_generate_v4(),
  table_name text not null default 'Table A',
  mission_number text not null,
  title text not null,
  layout_name text,
  layout_image_url text,
  briefing text,
  allowed_phases int[] not null default '{1,2,3,4}',
  created_at timestamptz default now()
);

alter table public.missions add column if not exists table_name text not null default 'Table A';
alter table public.missions add column if not exists mission_number text not null default '1';
alter table public.missions add column if not exists title text;
alter table public.missions add column if not exists layout_name text;
alter table public.missions add column if not exists layout_image_url text;
alter table public.missions add column if not exists briefing text;
alter table public.missions add column if not exists allowed_phases int[] not null default '{1,2,3,4}';

create table if not exists public.faction_crusade_entries (
  id uuid primary key default uuid_generate_v4(),
  faction text not null default 'Core Armageddon',
  entry_type text not null check (entry_type in ('Agenda', 'Faction Rule', 'Battle Honour', 'Crusade Relic')),
  title text not null,
  unit_filter text default 'Any',
  cp_bonus int default 1,
  description text not null,
  created_at timestamptz default now()
);

create table if not exists public.matches (
  id uuid primary key default uuid_generate_v4(),
  match_code text unique not null,
  status text not null default 'live' check (status in ('setup', 'live', 'completed')),
  phase int not null default 1,
  points_cap int not null default 500,
  attacker_force_id uuid not null references public.crusade_forces(id) on delete cascade,
  defender_force_id uuid not null references public.crusade_forces(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete set null,
  mission_snapshot jsonb,
  tile_flags jsonb default '{"munitorum": false, "comms": false, "launchTower": false, "crashLanding": false}'::jsonb,
  attacker_agendas jsonb default '[]'::jsonb,
  defender_agendas jsonb default '[]'::jsonb,
  hotseat_enabled boolean not null default true,
  attacker_cp int not null default 0,
  defender_cp int not null default 0,
  attacker_primary int not null default 0,
  attacker_secondary int not null default 0,
  defender_primary int not null default 0,
  defender_secondary int not null default 0,
  unit_live_state jsonb default '{}'::jsonb,
  battle_log jsonb default '[]'::jsonb,
  victor_force_id uuid references public.crusade_forces(id) on delete set null,
  created_at timestamptz default now(),
  completed_at timestamptz
);

alter table public.matches add column if not exists match_code text;
alter table public.matches add column if not exists mission_snapshot jsonb;
alter table public.matches add column if not exists attacker_agendas jsonb default '[]'::jsonb;
alter table public.matches add column if not exists defender_agendas jsonb default '[]'::jsonb;
alter table public.matches add column if not exists hotseat_enabled boolean not null default true;
alter table public.matches add column if not exists attacker_cp int not null default 0;
alter table public.matches add column if not exists defender_cp int not null default 0;
alter table public.matches add column if not exists attacker_primary int not null default 0;
alter table public.matches add column if not exists attacker_secondary int not null default 0;
alter table public.matches add column if not exists defender_primary int not null default 0;
alter table public.matches add column if not exists defender_secondary int not null default 0;
alter table public.matches add column if not exists unit_live_state jsonb default '{}'::jsonb;
alter table public.matches add column if not exists battle_log jsonb default '[]'::jsonb;
alter table public.matches add column if not exists victor_force_id uuid references public.crusade_forces(id) on delete set null;
alter table public.matches add column if not exists completed_at timestamptz;

update public.matches
set match_code = 'arm-' || substr(replace(id::text, '-', ''), 1, 6)
where match_code is null;

alter table public.matches alter column match_code set not null;
create unique index if not exists matches_match_code_idx on public.matches (match_code);

do $$
begin
  alter publication supabase_realtime add table public.matches;
exception when others then
  null;
end $$;

alter table public.profiles enable row level security;
alter table public.crusade_forces enable row level security;
alter table public.crusade_units enable row level security;
alter table public.campaign_tiles enable row level security;
alter table public.hellscape_rules enable row level security;
alter table public.missions enable row level security;
alter table public.faction_crusade_entries enable row level security;
alter table public.matches enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin = true
  );
$$;

create or replace function public.can_view_force(target_force_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select
    public.is_admin()
    or exists (
      select 1 from public.crusade_forces cf
      where cf.id = target_force_id
        and (cf.user_id = auth.uid() or cf.owner_id = auth.uid())
    )
    or exists (
      select 1 from public.matches m
      join public.crusade_forces my_f
        on (my_f.user_id = auth.uid() or my_f.owner_id = auth.uid())
      where (m.attacker_force_id = target_force_id and m.defender_force_id = my_f.id)
         or (m.defender_force_id = target_force_id and m.attacker_force_id = my_f.id)
    );
$$;

drop policy if exists "Profiles readable by authenticated" on public.profiles;
create policy "Profiles readable by authenticated" on public.profiles
  for select using (auth.role() = 'authenticated');

drop policy if exists "Profiles self update" on public.profiles;
create policy "Profiles self update" on public.profiles
  for update using (auth.uid() = id);

drop policy if exists "Forces visible only to owner, linked match opponent, or admin" on public.crusade_forces;
create policy "Forces visible only to owner, linked match opponent, or admin" on public.crusade_forces
  for select using (public.can_view_force(id));

drop policy if exists "Forces insert by owner" on public.crusade_forces;
create policy "Forces insert by owner" on public.crusade_forces
  for insert with check (auth.uid() = coalesce(user_id, owner_id));

drop policy if exists "Forces update by owner or linked match or admin" on public.crusade_forces;
create policy "Forces update by owner or linked match or admin" on public.crusade_forces
  for update using (public.can_view_force(id));

drop policy if exists "Units visible only via visible force" on public.crusade_units;
create policy "Units visible only via visible force" on public.crusade_units
  for select using (public.can_view_force(force_id));

drop policy if exists "Units write via visible force" on public.crusade_units;
create policy "Units write via visible force" on public.crusade_units
  for all using (public.can_view_force(force_id));

drop policy if exists "Read campaign_tiles" on public.campaign_tiles;
create policy "Read campaign_tiles" on public.campaign_tiles for select using (true);
drop policy if exists "Admin write campaign_tiles" on public.campaign_tiles;
create policy "Admin write campaign_tiles" on public.campaign_tiles for all using (public.is_admin());

drop policy if exists "Read hellscape_rules" on public.hellscape_rules;
create policy "Read hellscape_rules" on public.hellscape_rules for select using (true);
drop policy if exists "Admin write hellscape_rules" on public.hellscape_rules;
create policy "Admin write hellscape_rules" on public.hellscape_rules for all using (public.is_admin());

drop policy if exists "Read missions" on public.missions;
create policy "Read missions" on public.missions for select using (true);
drop policy if exists "Admin write missions" on public.missions;
create policy "Admin write missions" on public.missions for all using (public.is_admin());

drop policy if exists "Read faction_crusade_entries" on public.faction_crusade_entries;
create policy "Read faction_crusade_entries" on public.faction_crusade_entries for select using (true);
drop policy if exists "Admin write faction_crusade_entries" on public.faction_crusade_entries;
create policy "Admin write faction_crusade_entries" on public.faction_crusade_entries for all using (public.is_admin());

drop policy if exists "Matches readable by participants or admin" on public.matches;
create policy "Matches readable by participants or admin" on public.matches
  for select using (
    public.is_admin()
    or public.can_view_force(attacker_force_id)
    or public.can_view_force(defender_force_id)
  );

drop policy if exists "Matches insert by authenticated" on public.matches;
create policy "Matches insert by authenticated" on public.matches
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "Matches update by participants or admin" on public.matches;
create policy "Matches update by participants or admin" on public.matches
  for update using (
    public.is_admin()
    or public.can_view_force(attacker_force_id)
    or public.can_view_force(defender_force_id)
  );

-- ---------------------------------------------------------------------------
-- Optional global campaign phase tracker (additive; safe if already present)
-- Used for default phase / Final Conflict banner across the app.
-- Tile ownership remains the source of truth on campaign_tiles.
-- ---------------------------------------------------------------------------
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
