import { Alliance, CrusadeRank, ScoringMode } from "@/types/crusade";

export const EXCLUSIVE_ADMIN_DISCORD_ID = "860039371822596116";

export const ALLIANCES: {
  name: Alliance;
  subtitle: string;
  colorClass: string;
  badgeClass: string;
}[] = [
  {
    name: "Gatebreakers",
    subtitle: "Imperium Adjacent",
    colorClass: "text-amber-400 border-amber-500/40 bg-amber-950/30",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  {
    name: "Marauders",
    subtitle: "Xenos Adjacent",
    colorClass: "text-emerald-400 border-emerald-500/40 bg-emerald-950/30",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  {
    name: "Desecrators",
    subtitle: "Heretic Adjacent",
    colorClass: "text-rose-400 border-rose-500/40 bg-rose-950/30",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
];

export function getActivePointsLimit(phase: number, finalConflict: boolean): number {
  if (finalConflict) return 3000;
  switch (phase) {
    case 1:
      return 500;
    case 2:
      return 1000;
    case 3:
      return 1500;
    case 4:
      return 2000;
    default:
      return 1000;
  }
}

export function clampUnitXp(rawXp: number, keywords: string[]): number {
  const safeXp = Math.max(0, Math.floor(rawXp));
  const isCharacter = keywords.some((k) => k.toLowerCase() === "character");
  if (!isCharacter && safeXp > 30) {
    return 30;
  }
  return safeXp;
}

export function calculateRank(xp: number, keywords: string[]): CrusadeRank {
  const effectiveXp = clampUnitXp(xp, keywords);
  if (effectiveXp >= 51) return "Legendary";
  if (effectiveXp >= 31) return "Heroic";
  if (effectiveXp >= 16) return "Battle-Hardened";
  if (effectiveXp >= 6) return "Blooded";
  return "Battle-Ready";
}

export function calculateUnitCrusadePoints(
  battleHonours: string[],
  keywords: string[],
  extraCrusadePoints = 0
): number {
  const isTitanic = keywords.some((k) => k.toUpperCase() === "TITANIC");
  const perHonour = isTitanic ? 2 : 1;
  return battleHonours.length * perHonour + extraCrusadePoints;
}

export function calculateCrusadeBlessing(
  ownCrusadePoints: number,
  opponentCrusadePoints: number
): number {
  const diff = opponentCrusadePoints - ownCrusadePoints;
  if (diff <= 0) return 0;
  if (diff >= 15) return 3;
  if (diff >= 8) return 2;
  return 1;
}

export function getVpCapForMode(mode: ScoringMode): number {
  return mode === "Tandem [150 VP Cap]" ? 150 : 100;
}

export function isUnboundControlledByWarp(warpCounters: number): boolean {
  return warpCounters >= 3;
}

export function freshRecruitsCostFromHonours(battleHonoursCount: number): number {
  if (battleHonoursCount <= 0) return 1;
  if (battleHonoursCount === 1) return 2;
  if (battleHonoursCount === 2) return 3;
  return 4;
}
