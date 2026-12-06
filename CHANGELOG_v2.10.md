# v2.10.0 — missionRoller aligned to schema_v2 MissionRecord

## Fix
`src/lib/missionRoller.ts` still used the old `schema.sql` mission shape:
- `table_type`, `name`, `layout`, `scoring_method`, required `phase`

Active types / admin / setup use schema_v2:
- `table_name`, `title`, `layout_name`, `mission_number`, `allowed_phases`, optional `roll_code` / `phase`

Rewrote finder + fallbacks + log labels to the schema_v2 fields. Roll logic (phase 1 symmetrical, 2–4 table A/B redirects) unchanged.

## Note
`missionRoller` is still unused by Match Setup (which picks randomly among `allowed_phases`). It is typechecked because it lives under `src/lib/`. Wiring setup to `resolveMissionRoll` is a good next enhancement.
