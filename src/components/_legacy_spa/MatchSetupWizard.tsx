"use client";

import React, { useMemo, useState } from "react";
import { Dices, Swords, CheckSquare, Square, Play } from "lucide-react";
import {
  Alliance,
  CampaignState,
  CrusadeForce,
  MatchRecord,
  MissionRecord,
  ScoringMode,
  UnitRecord,
} from "@/types/crusade";
import {
  calculateCrusadeBlessing,
  getActivePointsLimit,
} from "@/lib/crusadeRules";
import { MissionRollResult, resolveMissionRoll } from "@/lib/missionRoller";

interface MatchSetupWizardProps {
  campaignState: CampaignState;
  missions: MissionRecord[];
  forces: CrusadeForce[];
  units: UnitRecord[];
  onCreateMatch: (matchPayload: Omit<MatchRecord, "id" | "created_at">) => Promise<MatchRecord>;
}

export default function MatchSetupWizard({
  campaignState,
  missions,
  forces,
  units,
  onCreateMatch,
}: MatchSetupWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [attackerForceId, setAttackerForceId] = useState<string>(forces[0]?.id ?? "");
  const [defenderForceId, setDefenderForceId] = useState<string>(forces[1]?.id ?? forces[0]?.id ?? "");
  const [launchTowerChallenge, setLaunchTowerChallenge] = useState<boolean>(false);
  const [crashLandingBattle, setCrashLandingBattle] = useState<boolean>(false);

  const attackerForce = forces.find((f) => f.id === attackerForceId) ?? forces[0];
  const defenderForce = forces.find((f) => f.id === defenderForceId) ?? forces[0];

  const attackerUnits = useMemo(
    () => units.filter((u) => u.force_id === attackerForce?.id),
    [units, attackerForce]
  );
  const defenderUnits = useMemo(
    () => units.filter((u) => u.force_id === defenderForce?.id),
    [units, defenderForce]
  );

  const [musteredAttackerIds, setMusteredAttackerIds] = useState<Record<string, boolean>>({});
  const [musteredDefenderIds, setMusteredDefenderIds] = useState<Record<string, boolean>>({});

  const phaseCap = getActivePointsLimit(
    campaignState.current_phase,
    campaignState.final_conflict_active
  );

  const selectedAttackerUnits = attackerUnits.filter((u) => musteredAttackerIds[u.id]);
  const selectedDefenderUnits = defenderUnits.filter((u) => musteredDefenderIds[u.id]);

  const attackerPts = selectedAttackerUnits.reduce((s, u) => s + u.total_pts, 0);
  const defenderPts = selectedDefenderUnits.reduce((s, u) => s + u.total_pts, 0);

  const attackerCP = selectedAttackerUnits.reduce((s, u) => s + u.crusade_points, 0);
  const defenderCP = selectedDefenderUnits.reduce((s, u) => s + u.crusade_points, 0);

  const attackerBlessing = calculateCrusadeBlessing(attackerCP, defenderCP);
  const defenderBlessing = calculateCrusadeBlessing(defenderCP, attackerCP);

  const [rollResult, setRollResult] = useState<MissionRollResult | null>(null);
  const [scoringMode, setScoringMode] = useState<ScoringMode>("Mission Scoring");
  const [attackerAgendas, setAttackerAgendas] = useState<string[]>([]);
  const [defenderAgendas, setDefenderAgendas] = useState<string[]>([]);
  const [launching, setLaunching] = useState(false);

  const handleRollMission = () => {
    const res = resolveMissionRoll(campaignState.current_phase, missions);
    setRollResult(res);
  };

  const toggleAgenda = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    agendaName: string
  ) => {
    if (list.includes(agendaName)) {
      setList(list.filter((a) => a !== agendaName));
    } else if (list.length < 2) {
      setList([...list, agendaName]);
    }
  };

  const handleLaunchMatch = async () => {
    if (!attackerForce || !defenderForce) return;
    const chosenMission =
      rollResult?.mission ??
      missions[0] ?? {
        id: null,
        name: "Total Dominion",
        layout: "Hammer and Anvil Layout",
      };

    setLaunching(true);
    try {
      const allMustered = [...selectedAttackerUnits, ...selectedDefenderUnits];
      const unitStates: MatchRecord["live_state"]["unitStates"] = {};
      for (const u of allMustered) {
        unitStates[u.id] = {
          unitId: u.id,
          name: u.custom_name || u.name,
          warpCounters: 0,
          killsInMatch: 0,
          destroyed: false,
          markedForGreatness: false,
          isUnboundAdversary: u.is_unbound_adversary,
        };
      }

      await onCreateMatch({
        created_by: null,
        attacker_force_id: attackerForce.id,
        defender_force_id: defenderForce.id,
        attacker_name: attackerForce.force_name,
        defender_name: defenderForce.force_name,
        attacker_alliance: attackerForce.alliance as Alliance,
        defender_alliance: defenderForce.alliance as Alliance,
        phase: campaignState.current_phase,
        points_cap: phaseCap,
        launch_tower_challenge: launchTowerChallenge,
        crash_landing_battle: crashLandingBattle,
        mission_id: chosenMission.id,
        mission_name: chosenMission.name,
        mission_layout: chosenMission.layout,
        roll_log: rollResult?.formattedLog ?? ["Manual/Default mission selection"],
        scoring_mode: scoringMode,
        attacker_agendas: attackerAgendas,
        defender_agendas: defenderAgendas,
        status: "live",
        live_state: {
          battleRound: 1,
          attackerCP: 2 + attackerBlessing,
          defenderCP: 2 + defenderBlessing,
          attackerPrimaryVP: 0,
          attackerSecondaryVP: 0,
          defenderPrimaryVP: 0,
          defenderSecondaryVP: 0,
          unitStates,
          eventLog: [
            {
              id: `ev-${Date.now()}`,
              round: 1,
              text: `Battle started: ${attackerForce.force_name} (Attacker) vs ${defenderForce.force_name} (Defender) on ${chosenMission.name}.`,
              timestamp: new Date().toISOString(),
            },
          ],
        },
        post_battle_summary: null,
      });
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { n: 1, label: "1. Roles & Tile Flags" },
          { n: 2, label: "2. Muster & Crusade Blessings" },
          { n: 3, label: "3. Mission Roller" },
          { n: 4, label: "4. Scoring & Agendas" },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStep(s.n as 1 | 2 | 3 | 4)}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border ${
              step === s.n
                ? "bg-amber-500 text-gray-950 border-amber-400"
                : "bg-ash-900 text-gray-300 border-ash-700 hover:bg-ash-800"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-5">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-amber-400" />
            Select Attacker / Challenger, Defender & Special Hex Tiles
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Attacker / Challenger Force
              </label>
              <select
                value={attackerForceId}
                onChange={(e) => setAttackerForceId(e.target.value)}
                className="w-full rounded-lg bg-ash-800 border border-ash-700 p-2.5 text-sm text-white"
              >
                {forces.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.force_name} ({f.alliance} • {f.faction})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Defender Force
              </label>
              <select
                value={defenderForceId}
                onChange={(e) => setDefenderForceId(e.target.value)}
                className="w-full rounded-lg bg-ash-800 border border-ash-700 p-2.5 text-sm text-white"
              >
                {forces.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.force_name} ({f.alliance} • {f.faction})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <label className="flex items-start gap-3 p-3.5 rounded-lg bg-ash-800 border border-ash-700 cursor-pointer">
              <input
                type="checkbox"
                checked={launchTowerChallenge}
                onChange={(e) => setLaunchTowerChallenge(e.target.checked)}
                className="mt-0.5 accent-amber-500"
              />
              <div>
                <div className="text-sm font-bold text-white">Launch Tower Challenge</div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Allows non-adjacent non-Hive/non-Named challenge; if Attacker loses, destroyed Attacker units auto-fail Out of Action and surviving Attacker units test.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 rounded-lg bg-ash-800 border border-ash-700 cursor-pointer">
              <input
                type="checkbox"
                checked={crashLandingBattle}
                onChange={(e) => setCrashLandingBattle(e.target.checked)}
                className="mt-0.5 accent-amber-500"
              />
              <div>
                <div className="text-sm font-bold text-white">Crash Landing Battle</div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Controlling Alliance unit ranking up in this match also earns a Relic (subject to Phase 2 max 2 / Phase 3 max 1 caps).
                </p>
              </div>
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-sm"
            >
              Next: Muster Units
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white">
              Muster Forces (Active Cap: {phaseCap} pts)
            </h2>
            <div className="flex gap-4 text-xs">
              <span className="text-amber-300">
                Attacker Blessing: <strong>+{attackerBlessing} CP</strong> ({attackerCP} Crusade Pts)
              </span>
              <span className="text-sky-300">
                Defender Blessing: <strong>+{defenderBlessing} CP</strong> ({defenderCP} Crusade Pts)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-lg bg-ash-800/70 border border-ash-700 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-white">
                  Attacker: {attackerForce?.force_name}
                </span>
                <span
                  className={`text-xs font-bold ${
                    attackerPts > phaseCap ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  {attackerPts} / {phaseCap} pts
                </span>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {attackerUnits.map((u) => {
                  const checked = Boolean(musteredAttackerIds[u.id]);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        setMusteredAttackerIds((p) => ({ ...p, [u.id]: !checked }))
                      }
                      className="w-full flex items-center justify-between p-2 rounded bg-ash-900 border border-ash-700 text-xs text-left"
                    >
                      <span className="flex items-center gap-2 text-white">
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-amber-400" />
                        ) : (
                          <Square className="w-4 h-4 text-gray-500" />
                        )}
                        {u.custom_name || u.name} ({u.rank}, {u.crusade_points} CP)
                      </span>
                      <span className="text-amber-300 font-semibold">{u.total_pts} pts</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg bg-ash-800/70 border border-ash-700 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-white">
                  Defender: {defenderForce?.force_name}
                </span>
                <span
                  className={`text-xs font-bold ${
                    defenderPts > phaseCap ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  {defenderPts} / {phaseCap} pts
                </span>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {defenderUnits.map((u) => {
                  const checked = Boolean(musteredDefenderIds[u.id]);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        setMusteredDefenderIds((p) => ({ ...p, [u.id]: !checked }))
                      }
                      className="w-full flex items-center justify-between p-2 rounded bg-ash-900 border border-ash-700 text-xs text-left"
                    >
                      <span className="flex items-center gap-2 text-white">
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-amber-400" />
                        ) : (
                          <Square className="w-4 h-4 text-gray-500" />
                        )}
                        {u.custom_name || u.name} ({u.rank}, {u.crusade_points} CP)
                      </span>
                      <span className="text-amber-300 font-semibold">{u.total_pts} pts</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded-lg bg-ash-800 text-gray-200 text-sm font-medium border border-ash-700"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-sm"
            >
              Next: Roll Mission
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Dices className="w-5 h-5 text-amber-400" />
                Phase {campaignState.current_phase} Mission Roller
              </h2>
              <p className="text-xs text-gray-400">
                Phase 1 uses 2d3 (reroll 33). Phases 2-4 roll 1d6 (1-3 Table A, 4-6 Table B) + 2d3 with exact phase table redirects.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRollMission}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-sm"
            >
              <Dices className="w-4 h-4" />
              Roll Armageddon Mission
            </button>
          </div>

          {rollResult && (
            <div className="rounded-lg bg-ash-800 border border-amber-500/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-base font-bold text-amber-300">
                    {rollResult.mission.name}{" "}
                    <span className="text-xs text-gray-300">
                      ({rollResult.tableUsed} • Code {rollResult.rollCode})
                    </span>
                  </div>
                  <div className="text-xs text-gray-200 mt-0.5">
                    Layout: <strong>{rollResult.mission.layout}</strong>
                  </div>
                </div>
              </div>
              {rollResult.mission.briefing && (
                <p className="text-xs text-gray-300">{rollResult.mission.briefing}</p>
              )}
              <div className="p-2.5 rounded bg-ash-950 border border-ash-700 text-xs font-mono text-gray-300 space-y-1">
                {rollResult.formattedLog.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-ash-800 text-gray-200 text-sm font-medium border border-ash-700"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-sm"
            >
              Next: Scoring & Agendas
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-5">
          <h2 className="text-lg font-bold text-white">
            Scoring Mode & Declare Agendas
          </h2>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-2">
              Scoring Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(["Mission Scoring", "11e Cards", "Tandem [150 VP Cap]"] as ScoringMode[]).map(
                (mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScoringMode(mode)}
                    className={`p-3 rounded-lg border text-xs sm:text-sm font-semibold ${
                      scoringMode === mode
                        ? "bg-amber-500/20 border-amber-400 text-amber-200"
                        : "bg-ash-800 border-ash-700 text-gray-300"
                    }`}
                  >
                    {mode}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-lg bg-ash-800 border border-ash-700 space-y-2">
              <div className="text-xs font-bold text-amber-300">
                Attacker Agendas (up to 2)
              </div>
              {(campaignState.agendas ?? []).map((ag) => (
                <label
                  key={ag.id}
                  className="flex items-start gap-2 text-xs text-gray-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={attackerAgendas.includes(ag.name)}
                    onChange={() => toggleAgenda(attackerAgendas, setAttackerAgendas, ag.name)}
                    className="mt-0.5 accent-amber-500"
                  />
                  <span>
                    <strong>{ag.name}</strong> (+{ag.xpReward} XP) — {ag.description}
                  </span>
                </label>
              ))}
            </div>

            <div className="p-3.5 rounded-lg bg-ash-800 border border-ash-700 space-y-2">
              <div className="text-xs font-bold text-sky-300">
                Defender Agendas (up to 2)
              </div>
              {(campaignState.agendas ?? []).map((ag) => (
                <label
                  key={ag.id}
                  className="flex items-start gap-2 text-xs text-gray-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={defenderAgendas.includes(ag.name)}
                    onChange={() => toggleAgenda(defenderAgendas, setDefenderAgendas, ag.name)}
                    className="mt-0.5 accent-amber-500"
                  />
                  <span>
                    <strong>{ag.name}</strong> (+{ag.xpReward} XP) — {ag.description}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center pt-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-4 py-2 rounded-lg bg-ash-800 text-gray-200 text-sm font-medium border border-ash-700"
            >
              Back
            </button>
            <button
              type="button"
              disabled={launching || !attackerForce || !defenderForce}
              onClick={handleLaunchMatch}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold text-sm disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              {launching ? "Starting Live Table..." : "Start Live Battle"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
