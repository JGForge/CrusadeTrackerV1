# Armageddon Crusade Tracker v2.6 (Warhammer 40,000 11th Edition)

Multi-page Next.js + Tailwind CSS v4 + Supabase Crusade campaign tracker for Armageddon.

## Setup
1. Paste `supabase/schema_v2.sql` into the Supabase SQL Editor and click **Run**.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_DISCORD_ID`, and `NEXT_PUBLIC_ADMIN_DISCORD_ID` in Vercel (or `.env.local` locally).
3. Run `npm install` and `npm run dev` (or push to `main` on GitHub for Vercel auto-deploy).

## v2.6 notes
- Fixed missing exports in `src/lib/crusadeRules.ts` (`ALLIANCES`, `getActivePointsLimit`, rank/CP helpers, etc.) that broke the Vercel typecheck.
- Extended `src/types/crusade.ts` with compatibility aliases used by older SPA components (`UnitRecord`, `victories`/`wins`, `requisition_points`/`rp_bank`, live-state shapes).
- Archived incomplete SPA shell components under `src/components/_legacy_spa/` and excluded them from `tsconfig` so the active app-router pages build cleanly. Restore from that folder if you want to resume the single-page client architecture.
