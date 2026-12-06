import { calculateRank, calculateUnitCrusadePoints, clampUnitXp } from "./crusadeRules";
import { CrusadeRank } from "@/types/crusade";

export interface ParsedUnit {
  sourceId: string;
  name: string;
  customName: string | null;
  keywords: string[];
  basePts: number;
  totalPts: number;
  wargear: string[];
  enhancements: string[];
  crusadeStats: Record<string, number | string>;
  attachedToId: string | null;
  attachedToName: string | null;
  xp: number;
  rank: CrusadeRank;
  battlesPlayed: number;
  battlesSurvived: number;
  kills: number;
  crusadePoints: number;
  battleHonours: string[];
  relics: string[];
  battleScars: string[];
  isUnboundAdversary: boolean;
}

export interface ParsedDetachment {
  name: string;
  detachmentPoints: number;
}

export interface ParsedNewRecruitRoster {
  rosterName: string;
  gameSystem: string;
  totalPoints: number;
  pointsLimit: number;
  faction: string;
  detachments: ParsedDetachment[];
  totalDetachmentPoints: number;
  forceDisposition: string;
  armageddonEnabled: boolean;
  orderOfBattle: {
    supplyLimit: number | null;
    requisitionPoints: number | null;
    battleTally: number | null;
    victories: number | null;
    imperatives: string[];
  };
  units: ParsedUnit[];
  unboundAdversaries: ParsedUnit[];
}

interface RawSelection {
  id?: string;
  name?: string;
  customName?: string;
  type?: string;
  number?: number;
  costs?: { name?: string; value?: number }[];
  categories?: { id?: string; name?: string; primary?: boolean }[];
  selections?: RawSelection[];
  associations?: { type?: string; to?: string; name?: string }[];
  incomingAssociations?: { type?: string; from?: string; name?: string }[];
}

interface RawForce {
  name?: string;
  catalogueName?: string;
  selections?: RawSelection[];
  forces?: RawForce[];
}

interface RawRosterWrapper {
  roster?: {
    name?: string;
    gameSystemName?: string;
    costs?: { name?: string; value?: number }[];
    costLimits?: { name?: string; value?: number }[];
    forces?: RawForce[];
  };
}

function getCostValue(
  costs: { name?: string; value?: number }[] | undefined,
  costName: string
): number {
  if (!Array.isArray(costs)) return 0;
  const match = costs.find(
    (c) => (c.name ?? "").toLowerCase() === costName.toLowerCase()
  );
  return typeof match?.value === "number" ? match.value : 0;
}

function collectAllSelections(selections: RawSelection[] | undefined): RawSelection[] {
  if (!Array.isArray(selections)) return [];
  const out: RawSelection[] = [];
  for (const sel of selections) {
    out.push(sel);
    if (Array.isArray(sel.selections)) {
      out.push(...collectAllSelections(sel.selections));
    }
  }
  return out;
}

function extractUnitDetails(sel: RawSelection, idToNameMap: Map<string, string>): ParsedUnit {
  const categories = Array.isArray(sel.categories)
    ? sel.categories
        .map((c) => c.name ?? "")
        .filter((name) => Boolean(name) && name !== "Uncategorized")
    : [];

  const isUnboundAdversary =
    categories.some((c) => c.toLowerCase().includes("unbound adversaries")) ||
    (sel.name ?? "").toLowerCase().includes("unbound adversaries");

  if (isUnboundAdversary && !categories.some((c) => c.toLowerCase() === "unbound adversaries")) {
    categories.push("Unbound Adversaries");
  }

  const basePts = getCostValue(sel.costs, "pts");
  const nested = collectAllSelections(sel.selections);

  let nestedPts = 0;
  const wargear: string[] = [];
  const enhancements: string[] = [];
  const crusadeStats: Record<string, number | string> = {};
  const battleHonours: string[] = [];
  const relics: string[] = [];
  const battleScars: string[] = [];

  let xp = 0;
  let battlesPlayed = 0;
  let battlesSurvived = 0;
  let kills = 0;
  let parsedCrusadePoints = 0;

  for (const sub of nested) {
    const subName = sub.name ?? "";
    const subLower = subName.toLowerCase();
    const subPts = getCostValue(sub.costs, "pts");
    nestedPts += subPts;

    const subCats = Array.isArray(sub.categories)
      ? sub.categories.map((c) => (c.name ?? "").toLowerCase())
      : [];

    const expCost = getCostValue(sub.costs, "Crusade: Experience");
    const cpCost = getCostValue(sub.costs, "Crusade Points");
    const honourCost = getCostValue(sub.costs, "Crusade: Battle Honours");

    if (subLower === "experience points") {
      xp = Math.max(xp, expCost || sub.number || 0);
      crusadeStats["Experience Points"] = xp;
    } else if (subLower === "battles played") {
      battlesPlayed = sub.number ?? 0;
      crusadeStats["Battles Played"] = battlesPlayed;
    } else if (subLower === "battles survived") {
      battlesSurvived = sub.number ?? 0;
      crusadeStats["Battles Survived"] = battlesSurvived;
    } else if (subLower === "enemy units destroyed") {
      kills = sub.number ?? 0;
      crusadeStats["Enemy Units Destroyed"] = kills;
    } else if (subLower === "warlord") {
      enhancements.push("Warlord");
    } else if (
      subCats.some((c) => c.includes("enhancement")) ||
      subLower.includes("superior creation")
    ) {
      if (subName) enhancements.push(subName);
    } else if (
      subLower.includes("relic") ||
      subLower.includes("caducatrix") ||
      subLower.includes("artefact")
    ) {
      if (subName) {
        relics.push(subName);
        if (cpCost > 0) parsedCrusadePoints += cpCost;
      }
    } else if (subLower.includes("scar") || subLower.includes("devastating blow")) {
      if (subName) battleScars.push(subName);
    } else if (honourCost > 0 || cpCost > 0 || subLower.includes("companion's watch")) {
      if (subName) battleHonours.push(subName);
      if (cpCost > 0) parsedCrusadePoints += cpCost;
    } else if (
      sub.type === "upgrade" &&
      !subLower.includes("experience") &&
      !subLower.includes("battles") &&
      !subLower.includes("enemy units")
    ) {
      if (subName) {
        wargear.push(subName);
      }
    }
  }

  const totalPts = basePts > 0 ? basePts + nestedPts : nestedPts;
  const clampedXp = clampUnitXp(xp, categories);

  // Prefer rank embedded in New Recruit unit names, e.g. "Allarus Custodians (Blooded)"
  const RANK_ORDER = [
    "Legendary",
    "Heroic",
    "Battle-hardened",
    "Blooded",
    "Battle-ready",
  ] as const;
  const nameForRank = `${sel.name ?? ""} ${sel.customName ?? ""}`;
  let rankFromName: string | null = null;
  for (const r of RANK_ORDER) {
    if (nameForRank.toLowerCase().includes(`(${r.toLowerCase()})`)) {
      rankFromName = r;
      break;
    }
  }
  const rank = (rankFromName as CrusadeRank) || calculateRank(clampedXp, categories);

  let attachedToId: string | null = null;
  let attachedToName: string | null = null;
  if (Array.isArray(sel.associations)) {
    const leadingAssoc = sel.associations.find(
      (a) => (a.name ?? "").toLowerCase() === "leading" && a.to
    );
    if (leadingAssoc && leadingAssoc.to) {
      attachedToId = leadingAssoc.to;
      attachedToName = idToNameMap.get(leadingAssoc.to) ?? leadingAssoc.to;
    }
  }

  const computedCP =
    parsedCrusadePoints > 0
      ? parsedCrusadePoints
      : calculateUnitCrusadePoints(battleHonours, categories, 0);

  return {
    sourceId: sel.id ?? `${sel.customName || sel.name || "unit"}-${Math.random().toString(36).slice(2, 7)}`,
    name: sel.name ?? "Unnamed Unit",
    customName: sel.customName ?? null,
    keywords: categories,
    basePts,
    totalPts,
    wargear,
    enhancements,
    crusadeStats,
    attachedToId,
    attachedToName,
    xp: clampedXp,
    rank,
    battlesPlayed,
    battlesSurvived,
    kills,
    crusadePoints: computedCP,
    battleHonours,
    relics,
    battleScars,
    isUnboundAdversary,
  };
}

export function parseNewRecruitJson(rawInput: string | RawRosterWrapper): ParsedNewRecruitRoster {
  const parsed: RawRosterWrapper =
    typeof rawInput === "string" ? JSON.parse(rawInput) : rawInput;

  const roster = parsed.roster;
  if (!roster || !Array.isArray(roster.forces) || roster.forces.length === 0) {
    throw new Error("Invalid New Recruit 11e JSON: missing roster.forces array.");
  }

  const rootForce = roster.forces[0];
  const subForces = Array.isArray(rootForce.forces) ? rootForce.forces : [];

  const totalPoints = getCostValue(roster.costs, "pts");
  const pointsLimit = getCostValue(roster.costLimits, "pts") || 2000;
  const faction =
    rootForce.catalogueName ||
    subForces[0]?.catalogueName ||
    "Unaligned";

  const detachments: ParsedDetachment[] = [];
  let forceDisposition = "";
  let armageddonEnabled = false;

  const orderOfBattle = {
    supplyLimit: null as number | null,
    requisitionPoints: null as number | null,
    battleTally: null as number | null,
    victories: null as number | null,
    imperatives: [] as string[],
  };

  const idToNameMap = new Map<string, string>();
  const allForceTrees: RawForce[] = [rootForce, ...subForces];
  for (const f of allForceTrees) {
    for (const item of collectAllSelections(f.selections)) {
      if (item.id) {
        idToNameMap.set(item.id, item.customName || item.name || item.id);
      }
    }
  }

  const units: ParsedUnit[] = [];
  const unboundAdversaries: ParsedUnit[] = [];

  for (const f of allForceTrees) {
    const topSelections = Array.isArray(f.selections) ? f.selections : [];
    for (const sel of topSelections) {
      const selName = sel.name ?? "";
      const selLower = selName.toLowerCase();

      if (selLower === "detachment") {
        for (const det of sel.selections ?? []) {
          if (det.name) {
            detachments.push({
              name: det.name,
              detachmentPoints: getCostValue(det.costs, "Detachment Points"),
            });
          }
        }
        continue;
      }

      if (selLower === "force disposition") {
        const disp = sel.selections?.[0]?.name;
        if (disp) forceDisposition = disp;
        continue;
      }

      if (selLower === "show/hide options") {
        const nestedOpts = collectAllSelections(sel.selections);
        if (
          nestedOpts.some((o) =>
            (o.name ?? "").toLowerCase().includes("armageddon content is enabled")
          )
        ) {
          armageddonEnabled = true;
        }
        continue;
      }

      if (selLower === "order of battle") {
        for (const oobItem of sel.selections ?? []) {
          const oobLower = (oobItem.name ?? "").toLowerCase();
          if (oobLower === "supply limit") {
            orderOfBattle.supplyLimit = oobItem.number ?? null;
          } else if (oobLower === "requisition points") {
            orderOfBattle.requisitionPoints = oobItem.number ?? null;
          } else if (oobLower === "battle tally") {
            orderOfBattle.battleTally = oobItem.number ?? null;
          } else if (oobLower === "victories") {
            orderOfBattle.victories = oobItem.number ?? null;
          } else if (oobItem.type === "upgrade" && oobItem.name) {
            orderOfBattle.imperatives.push(oobItem.name);
          }
        }
        continue;
      }

      if (sel.type === "unit" || sel.type === "model") {
        const unit = extractUnitDetails(sel, idToNameMap);
        if (unit.isUnboundAdversary) {
          unboundAdversaries.push(unit);
        } else {
          units.push(unit);
        }
      }
    }
  }

  const totalDetachmentPoints = detachments.reduce(
    (sum, d) => sum + d.detachmentPoints,
    0
  );

  return {
    rosterName: roster.name ?? "Imported Crusade Roster",
    gameSystem: roster.gameSystemName ?? "Warhammer 40,000 11th Edition",
    totalPoints,
    pointsLimit,
    faction,
    detachments,
    totalDetachmentPoints,
    forceDisposition,
    armageddonEnabled,
    orderOfBattle,
    units,
    unboundAdversaries,
  };
}
