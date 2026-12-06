import { CrusadeUnit } from "@/types/crusade";

export const EXCLUSIVE_ADMIN_DISCORD_ID =
  process.env.ADMIN_DISCORD_ID ||
  process.env.NEXT_PUBLIC_ADMIN_DISCORD_ID ||
  "860039371822596116";

export const RANK_THRESHOLDS = [
  { rank: "Battle-ready", minXp: 0 },
  { rank: "Blooded", minXp: 6 },
  { rank: "Battle-hardened", minXp: 16 },
  { rank: "Heroic", minXp: 31 },
  { rank: "Legendary", minXp: 51 },
];

export function getRankForXp(xp: number): string {
  let current = "Battle-ready";
  for (const tier of RANK_THRESHOLDS) {
    if (xp >= tier.minXp) current = tier.rank;
  }
  return current;
}

export function generateMatchCode(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let slug = "";
  for (let i = 0; i < 6; i++) {
    slug += chars[Math.floor(Math.random() * chars.length)];
  }
  return `arm-${slug}`;
}

export function unitMatchesFilter(unit: CrusadeUnit, filter: string): boolean {
  if (!filter || filter === "Any") return true;
  const f = filter.toLowerCase();
  if (f === "character") {
    return unit.unit_type.toLowerCase().includes("character") || unit.is_warlord;
  }
  if (f === "titanic") {
    return unit.is_titanic || unit.unit_type.toLowerCase().includes("titanic");
  }
  if (f === "vehicle") return unit.unit_type.toLowerCase().includes("vehicle");
  if (f === "monster") return unit.unit_type.toLowerCase().includes("monster");
  if (f === "infantry") return unit.unit_type.toLowerCase().includes("infantry");
  if (f === "mounted") return unit.unit_type.toLowerCase().includes("mounted");
  return (
    unit.unit_type.toLowerCase().includes(f) ||
    unit.faction_keywords.some((k) => k.toLowerCase().includes(f))
  );
}
