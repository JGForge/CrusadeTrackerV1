import { MissionRecord } from "@/types/crusade";

export type MissionTableName = "Symmetrical" | "Table A" | "Table B";

export interface RollStepLog {
  step: string;
  roll: number;
  outcome: string;
}

export interface MissionRollResult {
  phase: number;
  tableUsed: MissionTableName;
  rollCode: string;
  mission: MissionRecord;
  steps: RollStepLog[];
  formattedLog: string[];
}

function roll1d3(): number {
  return Math.floor(Math.random() * 3) + 1;
}

function roll1d6(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function roll2d3Code(): { tens: number; ones: number; code: string } {
  const tens = roll1d3();
  const ones = roll1d3();
  return { tens, ones, code: `${tens}${ones}` };
}

function missionMatchesPhase(m: MissionRecord, phase: number): boolean {
  if (Array.isArray(m.allowed_phases) && m.allowed_phases.length > 0) {
    return m.allowed_phases.includes(phase);
  }
  if (typeof m.phase === "number") {
    return m.phase === phase;
  }
  return true;
}

function missionTable(m: MissionRecord): string {
  return (m.table_name || "").trim();
}

function missionCode(m: MissionRecord): string {
  return String(m.roll_code || m.mission_number || "").trim();
}

function missionTitle(m: MissionRecord): string {
  return m.title || `Mission ${missionCode(m) || "??"}`;
}

function makeFallback(
  targetPhase: number,
  tableType: MissionTableName,
  code: string
): MissionRecord {
  return {
    id: `fallback-${targetPhase}-${tableType}-${code}`,
    table_name: tableType,
    mission_number: code,
    title: `Mission ${code}`,
    layout_name: "Standard 11e Armageddon Layout",
    layout_image_url: null,
    briefing: "Standard Crusade engagement on Armageddon.",
    allowed_phases: [targetPhase],
    roll_code: code,
    phase: targetPhase,
  };
}

/**
 * Resolve an Armageddon-style mission roll against the missions table.
 * Matches schema_v2 / admin UI fields: table_name, mission_number, allowed_phases, title.
 */
export function resolveMissionRoll(
  phase: number,
  missions: MissionRecord[]
): MissionRollResult {
  const safePhase = Math.min(4, Math.max(1, phase));
  const steps: RollStepLog[] = [];

  const findMission = (
    targetPhase: number,
    tableType: MissionTableName,
    code: string
  ): MissionRecord => {
    const exact = missions.find(
      (m) =>
        missionMatchesPhase(m, targetPhase) &&
        missionTable(m) === tableType &&
        missionCode(m) === code
    );
    if (exact) return exact;

    const anyPhaseMatch = missions.find(
      (m) => missionTable(m) === tableType && missionCode(m) === code
    );
    if (anyPhaseMatch) return anyPhaseMatch;

    const tableOnly = missions.find(
      (m) =>
        missionMatchesPhase(m, targetPhase) && missionTable(m) === tableType
    );
    if (tableOnly) return tableOnly;

    const phaseOnly = missions.find((m) => missionMatchesPhase(m, targetPhase));
    if (phaseOnly) return phaseOnly;

    return missions[0] ?? makeFallback(targetPhase, tableType, code);
  };

  // Phase 1 always uses Symmetrical table
  if (safePhase === 1) {
    let attempts = 0;
    while (attempts < 10) {
      attempts += 1;
      const { code } = roll2d3Code();
      const numericCode = Number(code);
      const mission = findMission(1, "Symmetrical", code);
      steps.push({
        step: "Phase 1 Symmetrical 2d3",
        roll: numericCode,
        outcome: `Selected ${missionTitle(mission)} (${code})`,
      });
      return {
        phase: 1,
        tableUsed: "Symmetrical",
        rollCode: code,
        mission,
        steps,
        formattedLog: steps.map((s) => `${s.step}: ${s.roll} — ${s.outcome}`),
      };
    }
  }

  // Phases 2–4: 1d6 chooses Table A or B, then 2d3 mission code with redirects
  let currentTable: MissionTableName = "Table A";
  const d6 = roll1d6();
  if (d6 <= 3) {
    currentTable = "Table A";
    steps.push({
      step: `Phase ${safePhase} 1d6 Table Roll`,
      roll: d6,
      outcome: "1-3 -> Table A",
    });
  } else {
    currentTable = "Table B";
    steps.push({
      step: `Phase ${safePhase} 1d6 Table Roll`,
      roll: d6,
      outcome: "4-6 -> Table B (Asymmetrical)",
    });
  }

  let guard = 0;
  while (guard < 12) {
    guard += 1;
    const { code } = roll2d3Code();
    const numericCode = Number(code);

    if (currentTable === "Table A") {
      if (code === "33") {
        steps.push({
          step: `Phase ${safePhase} Table A 2d3`,
          roll: numericCode,
          outcome: "33 -> Redirect to Table B (Asymmetrical)",
        });
        currentTable = "Table B";
        continue;
      }
      const mission = findMission(safePhase, "Table A", code);
      steps.push({
        step: `Phase ${safePhase} Table A 2d3`,
        roll: numericCode,
        outcome: `${missionTitle(mission)} (${code})`,
      });
      return {
        phase: safePhase,
        tableUsed: "Table A",
        rollCode: code,
        mission,
        steps,
        formattedLog: steps.map((s) => `${s.step}: ${s.roll} — ${s.outcome}`),
      };
    }

    // Table B
    if (safePhase === 2 && numericCode >= 21) {
      steps.push({
        step: "Phase 2 Table B 2d3",
        roll: numericCode,
        outcome: "21-33 -> Redirect to Table A",
      });
      currentTable = "Table A";
      continue;
    }
    if (safePhase === 3 && numericCode >= 31) {
      steps.push({
        step: "Phase 3 Table B 2d3",
        roll: numericCode,
        outcome: "31-33 -> Redirect to Table A",
      });
      currentTable = "Table A";
      continue;
    }
    if (safePhase === 4 && code === "33") {
      steps.push({
        step: "Phase 4 Table B 2d3",
        roll: numericCode,
        outcome: "33 -> Redirect to Table A",
      });
      currentTable = "Table A";
      continue;
    }

    const mission = findMission(safePhase, "Table B", code);
    steps.push({
      step: `Phase ${safePhase} Table B 2d3`,
      roll: numericCode,
      outcome: `${missionTitle(mission)} (${code})`,
    });
    return {
      phase: safePhase,
      tableUsed: "Table B",
      rollCode: code,
      mission,
      steps,
      formattedLog: steps.map((s) => `${s.step}: ${s.roll} — ${s.outcome}`),
    };
  }

  const fallback = findMission(safePhase, "Table A", "11");
  return {
    phase: safePhase,
    tableUsed: "Table A",
    rollCode: "11",
    mission: fallback,
    steps,
    formattedLog: steps.map((s) => `${s.step}: ${s.roll} — ${s.outcome}`),
  };
}
