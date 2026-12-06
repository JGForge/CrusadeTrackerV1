# v2.6.0 — build fix + app-router hardening

## Build-breaking fix
- Restored missing `crusadeRules` exports (`ALLIANCES`, `getActivePointsLimit`, rank/CP helpers, etc.).
- Archived incomplete SPA shell under `src/components/_legacy_spa/` (excluded in `tsconfig`).

## App-router consistency (this iteration)
- Phase points unified to **500 / 1000 / 1500 / 2000** (+ **3000** Final Conflict) via `PHASE_POINTS` / `PHASE_OPTIONS` / `getActivePointsLimit`.
- Match Setup uses shared helpers and defaults phase from `campaign_state` when present.
- Campaign overview alliance cards show live force counts, wins, and tile control.
- Forces create form uses `ALLIANCES`.
- Admin page: Campaign Phase & Final Conflict panel (upserts `campaign_state`).
- Additive SQL: `schema_v2_1_campaign_state.sql` for projects that already applied schema_v2.
- `CampaignState` type relaxed to match schema_v2 (tile ownership stays on `campaign_tiles`).

## Still good targets for versatility
- Crusade Blessing auto-calc on match start
- Live Unbound / warp counter helpers on match page
- Supply limit vs phase cap warnings on force detail
- Tile owner editing from Admin (if not already)
- Mission roller using `missionRoller.ts` roll codes instead of pure random among allowed_phases
