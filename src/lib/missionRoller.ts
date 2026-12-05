import { MissionRecord } from "@/types/crusade";

export interface RollStepLog {
  step: string;
  roll: number;
  outcome: string;
}

export interface MissionRollResult {
  phase: number;
  tableUsed: "Symmetrical" | "Table A" | "Table B";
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

export function resolveMissionRoll(
  phase: number,
  missions: MissionRecord[]
): MissionRollResult {
  const safePhase = Math.min(4, Math.max(1, phase));
  const steps: RollStepLog[] = [];

  const findMission = (
    targetPhase: number,
    tableType: "Symmetrical" | "Table A" | "Table B",
    code: string
  ): MissionRecord => {
    const exact = missions.find(
      (m) =>
        m.phase === targetPhase &&
        m.table_type === tableType &&
        m.roll_code === code
    );
    if (exact) return exact;

    const anyPhaseMatch = missions.find(
      (m) => m.table_type === tableType && m.roll_code === code
    );
    if (anyPhaseMatch) return anyPhaseMatch;

    return (
      missions[0] ?? {
        id: `fallback-${targetPhase}-${tableType}-${code}`,
        phase: targetPhase,
        table_type: tableType,
        roll_code: code,
        name: `Mission ${code}`,
        layout: "Standard 11e Armageddon Layout",
        scoring_method: "Mission Objectives",
        briefing: "Standard Crusade engagement on Armageddon.",
      }
    );
  };

  if (safePhase === 1) {
    let attempts = 0;
    while (attempts < 10) {
      attempts += 1;
      const { code } = roll2d3Code();
      if (code === "33") {
        steps.push({
          step: `Phase 1 2d3 Roll #${attempts}`,
          roll: 33,
          outcome: "Rolled 33 -> Reroll on Phase 1 Symmetrical table",
        });
        continue;
      }
      const mission = findMission(1, "Symmetrical", code);
      steps.push({
        step: `Phase 1 2d3 Roll #${attempts}`,
        roll: Number(code),
        outcome: `Selected ${mission.name} (${code})`,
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

  let currentTable: "Table A" | "Table B" = "Table A";
  const d6 = roll1d6();
  if (d6 <= 3) {
    currentTable = "Table A";
    steps.push({
      step: `Phase ${safePhase} 1d6 Table Roll`,
      roll: d6,
      outcome: "1-3 -> Table A (Symmetrical)",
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
        outcome: `${mission.name} (${code})`,
      });
      return {
        phase: safePhase,
        tableUsed: "Table A",
        rollCode: code,
        mission,
        steps,
        formattedLog: steps.map((s) => `${s.step}: ${s.roll} — ${s.outcome}`),
      };
    } else {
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
        outcome: `${mission.name} (${code})`,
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
