# v2.11.0 — New Recruit JSON import fixed for nested Crusade Army

## Problem
Force detail used a shallow parser on `roster.forces[0].selections` only.
New Recruit puts **Unbound Adversaries** on the root force and the real army under nested `forces[]` (e.g. "Crusade Army"). Result: only Unbound entries imported.

## Fix
- Wire `/forces/[forceId]` to `parseNewRecruitJson` (walks root + nested forces, splits army vs Unbound).
- Rank from name when present, e.g. `(Blooded)`.
- Optional file upload, "Also import Unbound", "Replace existing units".
- Sync Supply Limit / RP / battles / wins / detachments from Order of Battle onto the force.

## Expected for "1st Argentum Host - 1000pts.json"
Imports 4 Custodes units (2 Shield-Captains + 2 Allarus squads), skips 4 Unbound references unless opted in.
