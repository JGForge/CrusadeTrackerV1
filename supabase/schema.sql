-- Armageddon Crusade Campaign (Warhammer 40,000 11th Edition)
-- Complete PostgreSQL Schema, Seed Data, Auth Trigger & RLS Policies
-- Paste and run in the Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Profiles (synced with Supabase Auth Discord OAuth metadata)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_id text unique,
  display_name text not null default 'Crusader',
  username text not null default 'crusader',
  avatar_url text,
  alliance text check (alliance in ('Gatebreakers', 'Marauders', 'Desecrators')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Campaign State (single campaign row id = 1)
create table if not exists public.campaign_state (
  id integer primary key default 1 check (id = 1),
  campaign_name text not null default 'Armageddon Crusade — 11th Edition',
  current_phase integer not null default 1 check (current_phase between 1 and 4),
  final_conflict_active boolean not null default false,
  munitorium_owner text check (munitorium_owner in ('Gatebreakers', 'Marauders', 'Desecrators')),
  comms_center_owner text check (comms_center_owner in ('Gatebreakers', 'Marauders', 'Desecrators')),
  launch_tower_owner text check (launch_tower_owner in ('Gatebreakers', 'Marauders', 'Desecrators')),
  crash_landing_owner text check (crash_landing_owner in ('Gatebreakers', 'Marauders', 'Desecrators')),
  hellscape_rules jsonb not null default '[
    {"id": "ash-storms", "title": "Ash-Choked Skies", "effect": "Visibility beyond 24\" is reduced unless targeting TITANIC or AIRCRAFT units."},
    {"id": "magma-fissures", "title": "Tectonic Magma Fissures", "effect": "Infantry and Mounted units moving over hazard zones test or risk mortal wounds."},
    {"id": "warp-surge", "title": "Empyric Bleedthrough", "effect": "Warp Counters accumulate on active units; high counters empower Unbound Adversaries."}
  ]'::jsonb,
  agendas jsonb not null default '[
    {"id": "ag-1", "name": "Securing the Ash Wastes", "xpReward": 2, "description": "Score Primary objectives in at least two distinct Battle Rounds."},
    {"id": "ag-2", "name": "Hunt the Champion", "xpReward": 3, "description": "Destroy an enemy CHARACTER or MONSTER/VEHICLE unit."},
    {"id": "ag-3", "name": "Break Their Vanguard", "xpReward": 2, "description": "Destroy 2 or more enemy units during your turns."}
  ]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Missions & Roll Tables
create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  phase integer not null check (phase between 1 and 4),
  table_type text not null check (table_type in ('Symmetrical', 'Table A', 'Table B')),
  roll_code text not null,
  name text not null,
  layout text not null,
  scoring_method text not null default 'Mission Objectives',
  briefing text not null default '',
  created_at timestamptz not null default now()
);

-- 4. Crusade Forces (Order of Battle per player)
create table if not exists public.crusade_forces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  force_name text not null,
  alliance text not null check (alliance in ('Gatebreakers', 'Marauders', 'Desecrators')),
  faction text not null default 'Unaligned',
  detachment text not null default '',
  detachment_points integer not null default 0,
  force_disposition text not null default '',
  armageddon_enabled boolean not null default true,
  supply_limit integer not null default 1000,
  requisition_points integer not null default 5,
  battles_played integer not null default 0,
  victories integer not null default 0,
  crash_landing_phase2_uses integer not null default 0,
  crash_landing_phase3_uses integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Units inside Crusade Forces
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  force_id uuid not null references public.crusade_forces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  custom_name text,
  keywords text[] not null default '{}',
  base_pts integer not null default 0,
  total_pts integer not null default 0,
  wargear text[] not null default '{}',
  enhancements text[] not null default '{}',
  crusade_stats jsonb not null default '{}'::jsonb,
  attached_to_name text,
  xp integer not null default 0,
  rank text not null default 'Battle-Ready',
  battles_played integer not null default 0,
  battles_survived integer not null default 0,
  kills integer not null default 0,
  crusade_points integer not null default 0,
  battle_honours text[] not null default '{}',
  relics text[] not null default '{}',
  battle_scars text[] not null default '{}',
  is_unbound_adversary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Matches (Pre-Game Setup, Live Realtime Companion, Post-Battle Resolution)
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id) on delete set null,
  attacker_force_id uuid references public.crusade_forces(id) on delete set null,
  defender_force_id uuid references public.crusade_forces(id) on delete set null,
  attacker_name text not null,
  defender_name text not null,
  attacker_alliance text not null check (attacker_alliance in ('Gatebreakers', 'Marauders', 'Desecrators')),
  defender_alliance text not null check (defender_alliance in ('Gatebreakers', 'Marauders', 'Desecrators')),
  phase integer not null default 1 check (phase between 1 and 4),
  points_cap integer not null default 500,
  launch_tower_challenge boolean not null default false,
  crash_landing_battle boolean not null default false,
  mission_id uuid references public.missions(id) on delete set null,
  mission_name text not null,
  mission_layout text not null,
  roll_log text[] not null default '{}',
  scoring_mode text not null default 'Mission Scoring' check (scoring_mode in ('Mission Scoring', '11e Cards', 'Tandem [150 VP Cap]')),
  attacker_agendas text[] not null default '{}',
  defender_agendas text[] not null default '{}',
  status text not null default 'live' check (status in ('setup', 'live', 'post_battle', 'completed')),
  live_state jsonb not null default '{
    "battleRound": 1,
    "attackerCP": 2,
    "defenderCP": 2,
    "attackerPrimaryVP": 0,
    "attackerSecondaryVP": 0,
    "defenderPrimaryVP": 0,
    "defenderSecondaryVP": 0,
    "unitStates": {},
    "eventLog": []
  }'::jsonb,
  post_battle_summary jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Realtime on matches and campaign_state
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.campaign_state;

-- Trigger function: sync Discord OAuth metadata into public.profiles
-- Exclusive admin check: ONLY Discord ID 860039371822596116 gets is_admin = true.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_provider_id text;
  v_display_name text;
  v_username text;
  v_avatar_url text;
  v_is_admin boolean;
begin
  v_provider_id := coalesce(
    new.raw_user_meta_data->>'provider_id',
    new.raw_user_meta_data->>'sub',
    ''
  );
  v_display_name := coalesce(
    new.raw_user_meta_data->>'global_name',
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    'Crusader'
  );
  v_username := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'user_name',
    new.raw_user_meta_data->>'preferred_username',
    'crusader'
  );
  v_avatar_url := new.raw_user_meta_data->>'avatar_url';
  v_is_admin := (v_provider_id = '860039371822596116');

  insert into public.profiles (
    id,
    discord_id,
    display_name,
    username,
    avatar_url,
    is_admin
  )
  values (
    new.id,
    nullif(v_provider_id, ''),
    v_display_name,
    v_username,
    v_avatar_url,
    v_is_admin
  )
  on conflict (id) do update set
    discord_id = coalesce(excluded.discord_id, public.profiles.discord_id),
    display_name = excluded.display_name,
    username = excluded.username,
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    is_admin = (coalesce(excluded.discord_id, public.profiles.discord_id) = '860039371822596116'),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.campaign_state enable row level security;
alter table public.missions enable row level security;
alter table public.crusade_forces enable row level security;
alter table public.units enable row level security;
alter table public.matches enable row level security;

create or replace function public.is_campaign_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin = true
  );
$$;

create policy "Public profiles are viewable by authenticated and anon users"
  on public.profiles for select using (true);

create policy "Users can update own profile without escalating is_admin"
  on public.profiles for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and is_admin = (discord_id = '860039371822596116')
  );

create policy "Campaign state is viewable by everyone"
  on public.campaign_state for select using (true);

create policy "Only exclusive admin can mutate campaign_state"
  on public.campaign_state for all using (public.is_campaign_admin())
  with check (public.is_campaign_admin());

create policy "Missions are viewable by everyone"
  on public.missions for select using (true);

create policy "Only exclusive admin can mutate missions"
  on public.missions for all using (public.is_campaign_admin())
  with check (public.is_campaign_admin());

create policy "Crusade forces are viewable by everyone"
  on public.crusade_forces for select using (true);

create policy "Users can insert their own crusade forces"
  on public.crusade_forces for insert with check (auth.uid() = user_id);

create policy "Users can update own crusade forces or admin can update any"
  on public.crusade_forces for update using (auth.uid() = user_id or public.is_campaign_admin());

create policy "Users can delete own crusade forces or admin can delete any"
  on public.crusade_forces for delete using (auth.uid() = user_id or public.is_campaign_admin());

create policy "Units are viewable by everyone"
  on public.units for select using (true);

create policy "Users can insert units into their own forces"
  on public.units for insert with check (auth.uid() = user_id);

create policy "Users can update own units or admin can update any"
  on public.units for update using (auth.uid() = user_id or public.is_campaign_admin());

create policy "Users can delete own units or admin can delete any"
  on public.units for delete using (auth.uid() = user_id or public.is_campaign_admin());

create policy "Matches are viewable by everyone"
  on public.matches for select using (true);

create policy "Authenticated users can create matches"
  on public.matches for insert with check (auth.uid() is not null);

create policy "Authenticated users can update matches"
  on public.matches for update using (auth.uid() is not null);

create policy "Creator or admin can delete matches"
  on public.matches for delete using (auth.uid() = created_by or public.is_campaign_admin());

-- Seed campaign_state row (id = 1)
insert into public.campaign_state (
  id,
  campaign_name,
  current_phase,
  final_conflict_active,
  munitorium_owner,
  comms_center_owner,
  launch_tower_owner,
  crash_landing_owner
)
values (
  1,
  'Armageddon Crusade — 11th Edition',
  1,
  false,
  'Gatebreakers',
  'Marauders',
  'Desecrators',
  'Gatebreakers'
)
on conflict (id) do nothing;

-- Seed Phase 1 Symmetrical Missions (11-32)
insert into public.missions (phase, table_type, roll_code, name, layout, scoring_method, briefing) values
(1, 'Symmetrical', '11', 'Total Dominion', 'Hammer and Anvil: Take and Hold / Disruption Layout', 'Mission Objectives', 'Contested ash-plains around key relay pylons; hold central and flank markers.'),
(1, 'Symmetrical', '12', 'Empyric Distortion', 'Search and Destroy: Disruption / Priority Assets Layout', 'Mission Objectives', 'Warp rifts tear through industrial ruins, distorting sensors and objective priority.'),
(1, 'Symmetrical', '13', 'Metamorphosis', 'Crucible of Battle Layout', 'Mission Objectives', 'Shifting ash-storms and unstable terrain reward aggressive vanguard pushes.'),
(1, 'Symmetrical', '21', 'Lighting the Path', 'Tipping Point: Priority Assets / Disruption Layout', 'Mission Objectives', 'Ignite signal beacons across the slag fields before the storm closes in.'),
(1, 'Symmetrical', '22', 'Temporal Flux', 'Sweeping Engagement Layout', 'Mission Objectives', 'Chrono-anomalies flare across the battlefield, cycling high-value objectives.'),
(1, 'Symmetrical', '23', 'Offering of Blood', 'Search and Destroy Layout', 'Mission Objectives', 'Relentless close-quarters clashes fueled by blood-tithes and slaughter.'),
(1, 'Symmetrical', '31', 'Fighting Gravity', 'Dawn of War Layout', 'Mission Objectives', 'Crushing gravity eddies and debris falls test disciplined deployments.'),
(1, 'Symmetrical', '32', 'Seal the Rifts', 'Sweeping Engagement Layout', 'Mission Objectives', 'Close dimensional tears before Unbound Adversaries pour into reality.')
on conflict do nothing;

-- Seed Phase 2 Table A (11-32) & Table B (11-13)
insert into public.missions (phase, table_type, roll_code, name, layout, scoring_method, briefing) values
(2, 'Table A', '11', 'Total Dominion', 'Hammer and Anvil Layout', 'Mission Objectives', 'Escalating Phase 2 clash over symmetrical objective zones.'),
(2, 'Table A', '12', 'Empyric Distortion', 'Search and Destroy Layout', 'Mission Objectives', 'Warp distortion intensifies across priority asset sites.'),
(2, 'Table A', '13', 'Metamorphosis', 'Crucible of Battle Layout', 'Mission Objectives', 'Unstable terrain shifts mid-engagement.'),
(2, 'Table A', '21', 'Lighting the Path', 'Tipping Point Layout', 'Mission Objectives', 'Signal beacons guide reinforcing strike columns.'),
(2, 'Table A', '22', 'Temporal Flux', 'Sweeping Engagement Layout', 'Mission Objectives', 'Temporal eddies warp objective control.'),
(2, 'Table A', '23', 'Offering of Blood', 'Search and Destroy Layout', 'Mission Objectives', 'Brutal attrition in the ash wastes.'),
(2, 'Table A', '31', 'Fighting Gravity', 'Dawn of War Layout', 'Mission Objectives', 'Heavy grav-shear across the approach lanes.'),
(2, 'Table A', '32', 'Seal the Rifts', 'Sweeping Engagement Layout', 'Mission Objectives', 'Contain the widening warp fractures.'),
(2, 'Table B', '11', 'Brazen Bridge', 'Asymmetrical Narrative Layout (Phase 2)', 'Narrative Asymmetrical', 'Attacker storms an entrenched river/slag crossing held by the Defender.'),
(2, 'Table B', '12', 'Blood and Shadow', 'Asymmetrical Narrative Layout (Phase 2)', 'Narrative Asymmetrical', 'Ambush in the soot-shrouded ruins where shadows favor the defender.'),
(2, 'Table B', '13', 'Breakout', 'Asymmetrical Narrative Layout (Phase 2)', 'Narrative Asymmetrical', 'Encircled strike force fights to punch through an enemy cordon.')
on conflict do nothing;

-- Seed Phase 3 Table A (11-32) & Table B (11-13, 21-23)
insert into public.missions (phase, table_type, roll_code, name, layout, scoring_method, briefing) values
(3, 'Table A', '11', 'Total Dominion', 'Hammer and Anvil Layout', 'Mission Objectives', 'Major planetary assault over symmetrical objectives.'),
(3, 'Table A', '12', 'Empyric Distortion', 'Search and Destroy Layout', 'Mission Objectives', 'Severe empyric distortion across the warzone.'),
(3, 'Table A', '13', 'Metamorphosis', 'Crucible of Battle Layout', 'Mission Objectives', 'Volatile ground reshapes the front line.'),
(3, 'Table A', '21', 'Lighting the Path', 'Tipping Point Layout', 'Mission Objectives', 'High-stakes beacon lighting under heavy fire.'),
(3, 'Table A', '22', 'Temporal Flux', 'Sweeping Engagement Layout', 'Mission Objectives', 'Time-warped objectives demand rapid adaptation.'),
(3, 'Table A', '23', 'Offering of Blood', 'Search and Destroy Layout', 'Mission Objectives', 'Massive casualties feed the dark tide.'),
(3, 'Table A', '31', 'Fighting Gravity', 'Dawn of War Layout', 'Mission Objectives', 'Gravitational anomalies punish careless movement.'),
(3, 'Table A', '32', 'Seal the Rifts', 'Sweeping Engagement Layout', 'Mission Objectives', 'Critical rift-sealing operation.'),
(3, 'Table B', '11', 'Brazen Bridge', 'Asymmetrical Narrative Layout (Phase 3)', 'Narrative Asymmetrical', 'Assault across a fortified bridgehead.'),
(3, 'Table B', '12', 'Blood and Shadow', 'Asymmetrical Narrative Layout (Phase 3)', 'Narrative Asymmetrical', 'Night-shrouded strike and counter-ambush.'),
(3, 'Table B', '13', 'Breakout', 'Asymmetrical Narrative Layout (Phase 3)', 'Narrative Asymmetrical', 'Breakout from an armored pocket.'),
(3, 'Table B', '21', 'Trail of Blood', 'Asymmetrical Narrative Layout (Phase 3)', 'Narrative Asymmetrical', 'Relentless pursuit through shattered convoys and burning wreckage.'),
(3, 'Table B', '22', 'Temporal Raid', 'Asymmetrical Narrative Layout (Phase 3)', 'Narrative Asymmetrical', 'Precision raid into a time-locked stronghold.'),
(3, 'Table B', '23', 'Veil Between Worlds', 'Asymmetrical Narrative Layout (Phase 3)', 'Narrative Asymmetrical', 'Battle along a thinning boundary between realspace and the Warp.')
on conflict do nothing;

-- Seed Phase 4 Table A (11-32) & Table B (11-13, 21-23, 31-32)
insert into public.missions (phase, table_type, roll_code, name, layout, scoring_method, briefing) values
(4, 'Table A', '11', 'Total Dominion', 'Hammer and Anvil Layout', 'Mission Objectives', 'Full-scale war over symmetrical objective sectors.'),
(4, 'Table A', '12', 'Empyric Distortion', 'Search and Destroy Layout', 'Mission Objectives', 'Cataclysmic warp distortion across the sector.'),
(4, 'Table A', '13', 'Metamorphosis', 'Crucible of Battle Layout', 'Mission Objectives', 'Apocalyptic terrain shifts across the theater.'),
(4, 'Table A', '21', 'Lighting the Path', 'Tipping Point Layout', 'Mission Objectives', 'Final signal arrays lit amid planetary firestorm.'),
(4, 'Table A', '22', 'Temporal Flux', 'Sweeping Engagement Layout', 'Mission Objectives', 'Fractured timelines collide across the front.'),
(4, 'Table A', '23', 'Offering of Blood', 'Search and Destroy Layout', 'Mission Objectives', 'Total war of annihilation.'),
(4, 'Table A', '31', 'Fighting Gravity', 'Dawn of War Layout', 'Mission Objectives', 'Extreme gravity wells warp the entire engagement zone.'),
(4, 'Table A', '32', 'Seal the Rifts', 'Sweeping Engagement Layout', 'Mission Objectives', 'Desperate push to close major rifts.'),
(4, 'Table B', '11', 'Brazen Bridge', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'Climactic crossing of a heavily defended span.'),
(4, 'Table B', '12', 'Blood and Shadow', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'Deadly shadow war in the ruined hive sectors.'),
(4, 'Table B', '13', 'Breakout', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'Desperate breakout against overwhelming odds.'),
(4, 'Table B', '21', 'Trail of Blood', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'Bloody pursuit across devastated slag plains.'),
(4, 'Table B', '22', 'Temporal Raid', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'High-stakes raid into a temporal nexus.'),
(4, 'Table B', '23', 'Veil Between Worlds', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'Clash where reality and the Immaterium overlap.'),
(4, 'Table B', '31', 'Into the Mouth of Hell', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'Plunge directly into the heart of a daemon-infested bastion.'),
(4, 'Table B', '32', 'Assault the Warp Gate', 'Asymmetrical Narrative Layout (Phase 4)', 'Narrative Asymmetrical', 'Storm the primary Warp Gate anchoring enemy reinforcements.')
on conflict do nothing;
