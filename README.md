# Armageddon Crusade Tracker v2.10 (Warhammer 40,000 11th Edition)

App-router Next.js + Tailwind v4 + Supabase tracker for the Armageddon Crusade.

## Important
If `src/components/_legacy_spa/` exists on your branch, **delete it** before deploying.
`npm run build` will refuse to run while that folder is present.

```bash
git rm -r src/components/_legacy_spa
git commit -m "chore: remove legacy SPA"
```

## Setup
1. `supabase/schema_v2.sql` (fresh) or `schema_v2_1_campaign_state.sql` (additive phase table).
2. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_DISCORD_ID`, `NEXT_PUBLIC_ADMIN_DISCORD_ID`.
3. `npm install` && `npm run dev`.

## Phase points
1→500, 2→1000, 3→1500, 4→2000, Final Conflict→3000 (`src/lib/crusadeRules.ts`).
