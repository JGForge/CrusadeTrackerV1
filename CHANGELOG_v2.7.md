# v2.7.0 — type fix for unit honours/relics

## Build fix
- `CrusadeUnit.battle_honours` / `battle_scars` / `relics` were typed as `HonourOrRelic[] | string[]` for legacy SPA compatibility.
- Active app-router code (e.g. `src/app/forces/[forceId]/page.tsx`) accesses `.title` / `.cp_value`, which fails on the `string` branch.
- Restored strict `HonourOrRelic[]` for the active path. Legacy SPA remains archived under `_legacy_spa` (excluded from tsc).

## Carried from v2.6
- Phase caps 500/1000/1500/2000 (+ 3000 Final Conflict)
- Shared ALLIANCES / PHASE_OPTIONS / getActivePointsLimit
- Campaign overview live alliance stats
- Optional campaign_state + admin phase controls
- schema_v2_1_campaign_state.sql additive patch
