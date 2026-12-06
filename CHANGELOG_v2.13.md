# v2.13.0 — Endeavors, Oathsworn Campaigns, file import

## Narrative tracking on forces
- `endeavors` jsonb — Custodes Magisterium Lex Ultima imperatives (active/completed/failed/locked)
- `oathsworn_campaign` jsonb — SM/SW Oathsworn progress (battles completed/required)
- SQL: `supabase/schema_v2_2_force_narrative.sql` (run once)
- Force detail UI: add Endeavors from catalog, activate Oathsworn, bump battles

## Admin bulk import
- **Choose .json** file buttons for Agendas, Missions, and Narrative packs
- New **Narrative** importer for `Endeavour Imperative` + `Oathsworn Campaign` (+ bonus agendas)
- Expanded entry types in manual form

## Seeds
- `seed/agendas_armageddon_and_factions.json` — Core + Custodes + SW + SM/Astartes (+ Oathsworn bonus agendas)
- `seed/missions_armageddon.json` — 50 missions
- `seed/narrative_endeavors_and_oathsworn.json` — Custodes Endeavors, SW campaigns (Worthy of a Saga, Glory Seekers, Hunters Unleashed), SM Oathsworn shell + bonus agendas

## Match Setup
- Agenda picker still: Core Armageddon + force faction (aliases). Bonus agendas appear under faction tags once imported.
