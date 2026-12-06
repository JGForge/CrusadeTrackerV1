# Armageddon Crusade Tracker v2.5 (Warhammer 40,000 11th Edition)

Multi-page Next.js + Tailwind CSS v4 + Supabase Crusade campaign tracker for Armageddon.

## Setup
1. Paste `supabase/schema_v2.sql` into the Supabase SQL Editor and click **Run**.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_DISCORD_ID`, and `NEXT_PUBLIC_ADMIN_DISCORD_ID` in Vercel (or `.env.local` locally).
3. Run `npm install` and `npm run dev` (or push to `main` on GitHub for Vercel auto-deploy).
