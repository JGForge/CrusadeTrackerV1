import { Alliance, CrusadeUnit } from "@/types/crusade";

export const EXCLUSIVE_ADMIN_DISCORD_ID =
  process.env.ADMIN_DISCORD_ID ||
  process.env.NEXT_PUBLIC_ADMIN_DISCORD_ID ||
  "860039371822596116";

/** Campaign alliances for Armageddon territory play. */
export const ALLIANCES: {
  name: Alliance;
  subtitle: string;
  badgeClass: string;
  colorClass: string;
  borderClass: string;
}[] = [
  {
    name: "Gatebreakers",
    subtitle: "Imperium Adjacent",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    colorClass: "bg-amber-500/10 border-amber-500/50 text-amber-200",
    borderClass: "text-amber-400 border-amber-500/30",
  },
  {
    name: "Marauders",
    subtitle: "Xenos Adjacent",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    colorClass: "bg-emerald-500/10 border-emerald-500/50 text-emerald-200",
    borderClass: "text-emerald-400 border-emerald-500/30",
  },
  {
    name: "Desecrators",
    subtitle: "Heretic Adjacent",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    colorClass: "bg-rose-500/10 border-rose-500/50 text-rose-200",
    borderClass: "text-rose-400 border-rose-500/30",
  },
];

/**
 * Official Armageddon campaign points caps by phase.
 * Phase 1–4: 500 / 1000 / 1500 / 2000
 * Final Conflict (when active): 3000
 */
export const PHASE_POINTS: Record<number, number> = {
  1: 500,
  2: 1000,
  3: 1500,
  4: 2000,
};

export const FINAL_CONFLICT_POINTS = 3000;

export const PHASE_OPTIONS = [
  { phase: 1, label: "Phase 1 (500 pts)", points: 500 },
  { phase: 2, label: "Phase 2 (1000 pts)", points: 1000 },
  { phase: 3, label: "Phase 3 (1500 pts)", points: 1500 },
  { phase: 4, label: "Phase 4 (2000 pts)", points: 2000 },
] as const;

export function getActivePointsLimit(
  phase: number,
  finalConflictActive = false
): number {
  if (finalConflictActive) return FINAL_CONFLICT_POINTS;
  return PHASE_POINTS[phase] ?? PHASE_POINTS[1];
}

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

/** Rank from XP. Keywords reserved for future character/epic-hero specials. */
export function calculateRank(xp: number, _keywords: string[] = []): string {
  return getRankForXp(xp);
}

/** Soft cap on unit XP (Legendary threshold + buffer). */
export function clampUnitXp(xp: number, _keywords: string[] = []): number {
  return Math.max(0, Math.min(xp, 75));
}

/**
 * Crusade Points from battle honours / relics.
 * 1 CP per honour + 1 per relic; keywords reserved for future rules.
 */
export function calculateUnitCrusadePoints(
  honours: string[] | { title?: string }[],
  _keywords: string[] = [],
  relicCount = 0
): number {
  const honourCount = Array.isArray(honours) ? honours.length : 0;
  return honourCount + Math.max(0, relicCount);
}

/** Fresh Recruits RP cost scales with existing honours (min 1). */
export function freshRecruitsCostFromHonours(honourCount: number): number {
  return Math.max(1, 1 + Math.floor(Math.max(0, honourCount) / 2));
}

/** VP cap by scoring mode used on the live table. */
export function getVpCapForMode(mode?: string | null): number {
  if (!mode) return 100;
  const m = mode.toLowerCase();
  if (m.includes("fixed") || m.includes("primary")) return 50;
  if (m.includes("tactical")) return 40;
  return 100;
}

/** Unbound Adversary warp control threshold. */
export function isUnboundControlledByWarp(warpCounters: number): boolean {
  return warpCounters >= 3;
}

/**
 * Crusade Blessing CP bonus for the underdog force at match setup.
 */
export function calculateCrusadeBlessing(
  attackerCp: number,
  defenderCp: number
): { attackerBonus: number; defenderBonus: number } {
  const diff = attackerCp - defenderCp;
  if (Math.abs(diff) < 5) {
    return { attackerBonus: 0, defenderBonus: 0 };
  }
  if (diff > 0) {
    return {
      attackerBonus: 0,
      defenderBonus: Math.min(2, Math.floor(diff / 10) || 1),
    };
  }
  return {
    attackerBonus: Math.min(2, Math.floor(-diff / 10) || 1),
    defenderBonus: 0,
  };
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
