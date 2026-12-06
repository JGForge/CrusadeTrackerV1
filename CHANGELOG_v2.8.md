# v2.8.0 — typecheck hardening (remove SPA landmines)

## Why 2.6 / 2.7 still failed on Vercel
GitHub still typechecked `src/components/CampaignOverview.tsx` (and friends). That file used:
- `f.victories` (optional → "possibly undefined")
- other SPA-only field names / shapes

Excluding `_legacy_spa` only helps if those files are not also present at `src/components/*.tsx`. Partial merges put them back on `main`.

## v2.8 changes
1. **Deleted** all legacy SPA components and unused `AdminPanel`.
2. **Types** trimmed to schema_v2 + app-router only (wins/rp_bank, HonourOrRelic[] only, simplified CampaignState, CrusadeRank).
3. **Post-battle** LiveUnitTracker defaults always include `warp: 0`.
4. Active app-router features from v2.6/2.7 retained.

## Deploy note
Replace the whole tree on GitHub, or delete any leftover:
`src/components/CampaignOverview.tsx`, `ForceManager.tsx`, `CrusadeAppClient.tsx`, `LiveTableCompanion.tsx`, `MatchSetupWizard.tsx`, `Navbar.tsx`, `OnboardingModal.tsx`, `PostBattleWizard.tsx`, `AdminPanel.tsx`.
Leaving those on `main` will reproduce the Vercel error.
