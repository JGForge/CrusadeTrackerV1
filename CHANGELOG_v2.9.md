# v2.9.0 — force-remove legacy SPA from the typecheck path

## Root cause of the 2.8 Vercel failure
`src/components/_legacy_spa/CampaignOverview.tsx` was still on GitHub `main`.
Next.js typechecked it. After CampaignState was simplified, `munitorium_owner` no longer existed → build failed.

Excluding the folder in tsconfig is **not enough** if a previous commit left the files on `main` and exclude is missing or ignored.

## v2.9
1. **No `_legacy_spa` files in this package.**
2. `tsconfig.json` `include` narrowed to real app paths; `exclude` lists `_legacy_spa` explicitly.
3. **`prebuild` script** fails the build with a clear message if `src/components/_legacy_spa` still exists (so Vercel stops with instructions instead of a deep type error).
4. `.gitignore` ignores `src/components/_legacy_spa/`.

## Required one-time action on GitHub
```bash
git rm -r src/components/_legacy_spa
# also remove if present at the old path:
git rm -f src/components/CampaignOverview.tsx \
  src/components/CrusadeAppClient.tsx \
  src/components/ForceManager.tsx \
  src/components/LiveTableCompanion.tsx \
  src/components/MatchSetupWizard.tsx \
  src/components/Navbar.tsx \
  src/components/OnboardingModal.tsx \
  src/components/PostBattleWizard.tsx \
  src/components/AdminPanel.tsx 2>/dev/null
git commit -m "chore: remove legacy SPA components"
git push
```
Then push this 2.9 tree (or merge it) on top.
