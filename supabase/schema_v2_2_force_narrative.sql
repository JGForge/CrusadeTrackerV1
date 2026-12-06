-- v2.2 narrative tracking: Custodes Endeavors + Astartes/SW Oathsworn Campaigns
-- Safe to re-run.

alter table public.crusade_forces
  add column if not exists endeavors jsonb default '[]'::jsonb;

alter table public.crusade_forces
  add column if not exists oathsworn_campaign jsonb default null;

alter table public.crusade_forces
  add column if not exists narrative_notes text;

comment on column public.crusade_forces.endeavors is
  'Custodes Magisterium Lex Ultima endeavor imperatives: [{title, imperative, status, description}]';
comment on column public.crusade_forces.oathsworn_campaign is
  'Active Space Marines / Space Wolves Oathsworn Campaign: {name, faction, status, battles_required, battles_completed, description, bonus_agendas[]}';

-- Expand faction_crusade_entries entry_type for narrative catalogs
alter table public.faction_crusade_entries drop constraint if exists faction_crusade_entries_entry_type_check;
alter table public.faction_crusade_entries
  add constraint faction_crusade_entries_entry_type_check
  check (entry_type in (
    'Agenda',
    'Faction Rule',
    'Battle Honour',
    'Crusade Relic',
    'Oathsworn Campaign',
    'Endeavour Imperative'
  ));
