# Armageddon Crusade Tracker v2.7 (Warhammer 40,000 11th Edition)

Multi-page Next.js + Tailwind CSS v4 + Supabase Crusade campaign tracker for Armageddon.

## Architecture
**Active path:** App Router pages under `src/app/` (Campaign overview, Forces, Match Setup, Live match, Post-battle, Admin).

Legacy single-page shell components live in `src/components/_legacy_spa/` (excluded from TypeScript build).

## Setup
1. If this is a fresh project, run `supabase/schema_v2.sql` in the Supabase SQL Editor.
2. If `schema_v2` is **already** applied, optionally run `supabase/schema_v2_1_campaign_state.sql` for global phase / Final Conflict defaults.
3. Set env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_DISCORD_ID`, `NEXT_PUBLIC_ADMIN_DISCORD_ID`.
4. `npm install` → `npm run dev` (or push to GitHub for Vercel).

## Campaign points caps
| Phase | Cap |
|-------|-----|
| 1 | 500 |
| 2 | 1000 |
| 3 | 1500 |
| 4 | 2000 |
| Final Conflict | 3000 |

Shared via `getActivePointsLimit` / `PHASE_OPTIONS` in `src/lib/crusadeRules.ts`.

## Key surfaces
- `/` — Alliance standings, strategic tiles, hellscape rules, recent matches
- `/forces` — Create / list forces (wins, RP bank, linked opponents)
- `/forces/[id]` — Order of Battle + New Recruit JSON import
- `/matches/setup` — Phase-aware match setup, mission roll, agendas
- `/matches/[code]` — Live table companion
- `/matches/[code]/post-battle` — XP, scars, RP resolution
- `/admin` — Campaign phase control, missions, faction crusade entries
