# v2.6.0 — build fix + consistency pass

## Build-breaking fix
- `src/lib/crusadeRules.ts` was missing exports required by components:
  - `ALLIANCES`
  - `getActivePointsLimit`
  - `calculateRank`, `clampUnitXp`, `calculateUnitCrusadePoints`
  - `freshRecruitsCostFromHonours`
  - `getVpCapForMode`, `isUnboundControlledByWarp`, `calculateCrusadeBlessing`
- Vercel failed with: Module '"@/lib/crusadeRules"' has no exported member 'ALLIANCES'.

## Dual architecture inconsistency (important)
The repo currently contains **two parallel UI approaches**:

1. **Active (app router)** — `src/app/page.tsx`, `src/app/forces/*`, `src/app/matches/*`, etc.
   Uses: `wins`, `rp_bank`, `discord_username`, `CrusadeUnit`, `faction_keywords`, `points`, `unit_live_state`.

2. **Legacy SPA shell** (was incomplete) — `CampaignOverview`, `CrusadeAppClient`, `ForceManager`, `MatchSetupWizard`, `LiveTableCompanion`, `PostBattleWizard`, `Navbar`, `OnboardingModal`.
   Expected: `victories`, `requisition_points`, `display_name`, `UnitRecord`, `keywords`, `total_pts`, richer `live_state` / `MatchLiveState`.
   Nothing in the app router imported `CrusadeAppClient`, but Next still type-checked the files and failed the build.

**v2.6 action:** moved the SPA suite to `src/components/_legacy_spa/` and excluded that folder from `tsconfig.json` so production builds succeed. Rules + types were still expanded so the archived components are closer to compiling if restored.

## Other notes / remaining inconsistencies
- Schema: prefer `supabase/schema_v2.sql`. `schema.sql` is an older/alternate variant (e.g. `display_name` vs `discord_username`).
- Field aliases in types are optional for compatibility; prefer canonical columns (`wins`, `rp_bank`, `faction_keywords`, `points`) when writing new code against the app-router path.
- Phase points used by `getActivePointsLimit`: Phase 1 = 1000, Phase 2 = 1500, Phase 3+ = 2000, Final Conflict = 3000. Adjust in `crusadeRules.ts` if your campaign uses different caps (the matches/setup page previously hard-coded 500/1000/1500/2000 in one place).
- Zip you uploaded (v2.5) was missing many files that exist on GitHub `main` (missionRoller, newRecruitParser, SPA components, middleware, etc.). This package is based on the full GitHub tree + the fixes above.

## Suggested next steps
1. Deploy this package and confirm Vercel build is green.
2. Decide whether to finish the SPA path or delete `_legacy_spa` entirely.
3. Align `matches/setup` phase point dropdown with `getActivePointsLimit` so the UI and rules stay in sync.
4. Optionally rename DB columns or add views if you want `victories` / `requisition_points` as first-class names.
