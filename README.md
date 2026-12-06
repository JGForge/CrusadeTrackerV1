# Armageddon Crusade Tracker v2.8 (Warhammer 40,000 11th Edition)

Multi-page Next.js + Tailwind CSS v4 + Supabase Crusade campaign tracker for Armageddon.

## Architecture
**Only the App Router path is shipped.** Pages live under `src/app/`.

Do **not** restore `src/components/CampaignOverview.tsx`, `ForceManager.tsx`, `CrusadeAppClient.tsx`, etc. Those were an incomplete SPA shell and break Vercel typecheck.

## Setup
1. Fresh project: run `supabase/schema_v2.sql` in Supabase SQL Editor.
2. If schema_v2 is already applied: optionally run `supabase/schema_v2_1_campaign_state.sql`.
3. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_DISCORD_ID`, `NEXT_PUBLIC_ADMIN_DISCORD_ID`.
4. `npm install` → `npm run dev` (or push for Vercel).

## Phase points
Phase 1–4: 500 / 1000 / 1500 / 2000. Final Conflict: 3000.
Shared via `getActivePointsLimit` / `PHASE_OPTIONS` in `src/lib/crusadeRules.ts`.
