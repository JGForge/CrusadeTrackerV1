"use client";

import React, { useMemo, useState } from "react";
import { Copy, Check, Dices, Award, Skull, Coins } from "lucide-react";
import {
  CampaignState,
  CrusadeForce,
  MatchRecord,
  UnitRecord,
} from "@/types/crusade";
import {
  calculateRank,
  calculateUnitCrusadePoints,
  clampUnitXp,
} from "@/lib/crusadeRules";

interface PostBattleWizardProps {
  match: MatchRecord | null;
  campaignState: CampaignState;
  forces: CrusadeForce[];
  units: UnitRecord[];
  onApplyPostBattle: (params: {
    matchId: string;
    unitUpdates: { id: string; patch: Partial<UnitRecord> }[];
    forceUpdates: { id: string; patch: Partial<CrusadeForce> }[];
    summaryText: string;
  }) => Promise<void>;
}

export default function PostBattleWizard({
  match,
  campaignState,
  forces,
  units,
  onApplyPostBattle,
}: PostBattleWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [appliedDone, setAppliedDone] = useState(false);

  const matchUnits = useMemo(() => {
    if (!match) return [];
    const ids = Object.keys(match.live_state?.unitStates ?? {});
    if (ids.length > 0) {
      return units.filter((u) => ids.includes(u.id));
    }
    return units.filter(
      (u) => u.force_id === match.attacker_force_id || u.force_id === match.defender_force_id
    );
  }, [match, units]);

  const [markedForGreatnessId, setMarkedForGreatnessId] = useState<string>(
    matchUnits[0]?.id ?? ""
  );
  const [agendaXpBonus, setAgendaXpBonus] = useState<Record<string, number>>({});
  const [honourChoices, setHonourChoices] = useState<Record<string, string>>({});
  const [crashRelicUnitId, setCrashRelicUnitId] = useState<string>("");
  const [oooRolls, setOooRolls] = useState<Record<string, number>>({});
  const [winnerSide, setWinnerSide] = useState<"attacker" | "defender">("attacker");
  const [rpSpent, setRpSpent] = useState<number>(0);

  if (!match) {
    return (
      <div className="rounded-xl bg-ash-900 border border-ash-700 p-8 text-center text-sm text-gray-400">
        Select a match to resolve its 5-step post-battle sequence.
      </div>
    );
  }

  const attackerForce = forces.find((f) => f.id === match.attacker_force_id) ?? null;
  const defenderForce = forces.find((f) => f.id === match.defender_force_id) ?? null;

  const computedUnitPreview = matchUnits.map((u) => {
    const liveU = match.live_state?.unitStates?.[u.id];
    const isDestroyed = Boolean(liveU?.destroyed);
    const killsThisMatch = liveU?.killsInMatch ?? 0;

    const survivedBonus = isDestroyed ? 0 : 1;
    const greatnessBonus = markedForGreatnessId === u.id ? 3 : 0;
    const dealerOfDeathBonus = Math.floor(killsThisMatch / 3);
    const agendaBonus = agendaXpBonus[u.id] ?? 0;
    const totalXpGained = survivedBonus + greatnessBonus + dealerOfDeathBonus + agendaBonus;

    const nextXp = clampUnitXp(u.xp + totalXpGained, u.keywords);
    const nextRank = calculateRank(nextXp, u.keywords);
    const rankedUp = nextRank !== u.rank;

    const chosenHonour = honourChoices[u.id]?.trim();
    const nextHonours = chosenHonour ? [...u.battle_honours, chosenHonour] : [...u.battle_honours];

    const earnedCrashRelic =
      match.crash_landing_battle &&
      crashRelicUnitId === u.id &&
      (campaignState.current_phase === 2 || campaignState.current_phase === 3);

    const nextRelics = earnedCrashRelic
      ? [...u.relics, "Crash Landing Relic"]
      : [...u.relics];

    const isAttackerUnit = u.force_id === match.attacker_force_id;
    const attackerLostLaunchTower =
      match.launch_tower_challenge && winnerSide === "defender" && isAttackerUnit;

    const needsOooTest = isDestroyed || attackerLostLaunchTower;
    const rollValue = oooRolls[u.id];
    const autoFailedByLaunchTower = isDestroyed && attackerLostLaunchTower;
    const failedOoo =
      needsOooTest &&
      (autoFailedByLaunchTower || (typeof rollValue === "number" && rollValue === 1));

    const nextScars = failedOoo
      ? [
          ...u.battle_scars,
          autoFailedByLaunchTower
            ? "Battle Scar (Launch Tower Auto-Fail)"
            : "Battle Scar (Out of Action 1)",
        ]
      : [...u.battle_scars];

    const nextCP = calculateUnitCrusadePoints(nextHonours, u.keywords, nextRelics.length);

    return {
      unit: u,
      isDestroyed,
      totalXpGained,
      nextXp,
      nextRank,
      rankedUp,
      nextHonours,
      nextRelics,
      nextScars,
      needsOooTest,
      autoFailedByLaunchTower,
      rollValue,
      failedOoo,
      nextCP,
      killsThisMatch,
    };
  });

  const rollOooForAll = () => {
    const nextRolls: Record<string, number> = {};
    for (const item of computedUnitPreview) {
      if (item.needsOooTest) {
        nextRolls[item.unit.id] = Math.floor(Math.random() * 6) + 1;
      }
    }
    setOooRolls(nextRolls);
  };

  const calculateForceRpGain = (force: CrusadeForce | null, isWinner: boolean) => {
    if (!force) return 0;
    const baseRp = isWinner ? 2 : 1;
    const nextBattles = force.battles_played + 1;
    const commsBonus =
      campaignState.comms_center_owner === force.alliance && nextBattles % 2 === 0
        ? 1
        : 0;
    return baseRp + commsBonus;
  };

  const attackerRpGain = calculateForceRpGain(attackerForce, winnerSide === "attacker");
  const defenderRpGain = calculateForceRpGain(defenderForce, winnerSide === "defender");

  const summaryText = [
    "=== ARMAGEDDON 11E POST-BATTLE REPORT ===",
    `Mission: ${match.mission_name} (${match.mission_layout}) • Phase ${match.phase}`,
    `Attacker: ${match.attacker_name} (${match.attacker_alliance}) | Defender: ${match.defender_name} (${match.defender_alliance})`,
    `Victor: ${winnerSide === "attacker" ? match.attacker_name : match.defender_name}`,
    `Score: ${match.live_state.attackerPrimaryVP + match.live_state.attackerSecondaryVP} VP vs ${
      match.live_state.defenderPrimaryVP + match.live_state.defenderSecondaryVP
    } VP (${match.scoring_mode})`,
    `RP Earned: ${match.attacker_name} +${attackerRpGain} RP | ${match.defender_name} +${defenderRpGain} RP`,
    "--- Unit Updates ---",
    ...computedUnitPreview.map(
      (c) =>
        `• ${c.unit.custom_name || c.unit.name}: +${c.totalXpGained} XP -> ${c.nextXp} XP (${c.nextRank}, ${c.nextCP} CP)${
          c.failedOoo ? " [SCAR]" : ""
        }`
    ),
  ].join("\n");

  const handleFinalize = async () => {
    setSubmitting(true);
    try {
      const unitUpdates = computedUnitPreview.map((c) => ({
        id: c.unit.id,
        patch: {
          xp: c.nextXp,
          rank: c.nextRank,
          battles_played: c.unit.battles_played + 1,
          battles_survived: c.unit.battles_survived + (c.isDestroyed ? 0 : 1),
          kills: c.unit.kills + c.killsThisMatch,
          crusade_points: c.nextCP,
          battle_honours: c.nextHonours,
          relics: c.nextRelics,
          battle_scars: c.nextScars,
        },
      }));

      const forceUpdates: { id: string; patch: Partial<CrusadeForce> }[] = [];
      if (attackerForce) {
        const usedCrashP2 =
          match.crash_landing_battle &&
          crashRelicUnitId &&
          campaignState.current_phase === 2 &&
          campaignState.crash_landing_owner === attackerForce.alliance;
        const usedCrashP3 =
          match.crash_landing_battle &&
          crashRelicUnitId &&
          campaignState.current_phase === 3 &&
          campaignState.crash_landing_owner === attackerForce.alliance;

        forceUpdates.push({
          id: attackerForce.id,
          patch: {
            battles_played: attackerForce.battles_played + 1,
            victories: attackerForce.victories + (winnerSide === "attacker" ? 1 : 0),
            requisition_points: Math.max(
              0,
              attackerForce.requisition_points +
                attackerRpGain -
                (winnerSide === "attacker" ? rpSpent : 0)
            ),
            crash_landing_phase2_uses:
              attackerForce.crash_landing_phase2_uses + (usedCrashP2 ? 1 : 0),
            crash_landing_phase3_uses:
              attackerForce.crash_landing_phase3_uses + (usedCrashP3 ? 1 : 0),
          },
        });
      }

      if (defenderForce) {
        forceUpdates.push({
          id: defenderForce.id,
          patch: {
            battles_played: defenderForce.battles_played + 1,
            victories: defenderForce.victories + (winnerSide === "defender" ? 1 : 0),
            requisition_points: Math.max(
              0,
              defenderForce.requisition_points +
                defenderRpGain -
                (winnerSide === "defender" ? rpSpent : 0)
            ),
          },
        });
      }

      await onApplyPostBattle({
        matchId: match.id,
        unitUpdates,
        forceUpdates,
        summaryText,
      });
      setAppliedDone(true);
      setStep(5);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { n: 1, label: "1. XP & Agendas" },
          { n: 2, label: "2. Rank-Ups & Relic" },
          { n: 3, label: "3. Out of Action" },
          { n: 4, label: "4. RP & Comms Payout" },
          { n: 5, label: "5. Summary & Export" },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStep(s.n as 1 | 2 | 3 | 4 | 5)}
            className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border ${
              step === s.n
                ? "bg-amber-500 text-gray-950 border-amber-400"
                : "bg-ash-900 text-gray-300 border-ash-700"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
          <h2 className="text-lg font-bold text-white">
            Step 1: XP, Marked for Greatness (+3 XP) & Agendas
          </h2>
          <p className="text-xs text-gray-400">
            Surviving units gain +1 XP; 1 unit chosen for Marked for Greatness gains +3 XP (even if destroyed); every 3rd enemy unit destroyed grants +1 XP.
          </p>

          <div>
            <label className="block text-xs font-semibold text-amber-300 mb-1">
              Marked for Greatness (+3 XP)
            </label>
            <select
              value={markedForGreatnessId}
              onChange={(e) => setMarkedForGreatnessId(e.target.value)}
              className="w-full sm:w-96 rounded bg-ash-800 border border-ash-700 p-2 text-xs text-white"
            >
              <option value="">None</option>
              {matchUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.custom_name || u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            {computedUnitPreview.map((item) => (
              <div
                key={item.unit.id}
                className="p-3 rounded-lg bg-ash-800 border border-ash-700 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-white">
                    {item.unit.custom_name || item.unit.name}
                  </strong>{" "}
                  <span className="text-gray-400">
                    ({item.isDestroyed ? "Destroyed" : "Survived"} • Kills: {item.killsThisMatch})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 text-gray-300">
                    Agenda XP:
                    <input
                      type="number"
                      min={0}
                      max={6}
                      value={agendaXpBonus[item.unit.id] ?? 0}
                      onChange={(e) =>
                        setAgendaXpBonus((p) => ({
                          ...p,
                          [item.unit.id]: Number(e.target.value),
                        }))
                      }
                      className="w-14 rounded bg-ash-900 border border-ash-700 px-2 py-1 text-white"
                    />
                  </label>
                  <span className="font-bold text-amber-300">
                    +{item.totalXpGained} XP (Total: {item.nextXp})
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-amber-500 text-gray-950 font-bold text-sm"
            >
              Next: Rank-Ups & Relic
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            Step 2: Rank Advancements & Crash Landing Relic
          </h2>

          {match.crash_landing_battle && (
            <div className="p-3.5 rounded-lg bg-amber-950/30 border border-amber-500/40 text-xs space-y-2">
              <div className="font-bold text-amber-300">
                Crash Landing Tile Active — Controlling Alliance:{" "}
                {campaignState.crash_landing_owner ?? "None"} (Phase {campaignState.current_phase})
              </div>
              <p className="text-gray-300">
                Phase 2 cap: 2 uses/player • Phase 3 cap: 1 use/player • Phase 4: Inactive.
              </p>
              <select
                value={crashRelicUnitId}
                onChange={(e) => setCrashRelicUnitId(e.target.value)}
                className="rounded bg-ash-900 border border-ash-700 p-2 text-xs text-white"
              >
                <option value="">Select ranking-up unit for Crash Landing Relic (optional)</option>
                {computedUnitPreview
                  .filter((c) => c.rankedUp)
                  .map((c) => (
                    <option key={c.unit.id} value={c.unit.id}>
                      {c.unit.custom_name || c.unit.name} -&gt; {c.nextRank}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="space-y-2.5">
            {computedUnitPreview.map((item) => (
              <div
                key={item.unit.id}
                className="p-3 rounded-lg bg-ash-800 border border-ash-700 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-white">{item.unit.custom_name || item.unit.name}</strong>
                  <span className="ml-2 text-gray-300">
                    {item.unit.rank} -&gt;{" "}
                    <strong className={item.rankedUp ? "text-emerald-300" : "text-gray-200"}>
                      {item.nextRank}
                    </strong>{" "}
                    ({item.nextCP} CP)
                  </span>
                </div>
                {item.rankedUp && (
                  <input
                    type="text"
                    placeholder="Battle Honour (+1 CP, or +2 if TITANIC)..."
                    value={honourChoices[item.unit.id] ?? ""}
                    onChange={(e) =>
                      setHonourChoices((p) => ({
                        ...p,
                        [item.unit.id]: e.target.value,
                      }))
                    }
                    className="w-64 rounded bg-ash-900 border border-amber-500/40 px-2.5 py-1 text-white"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded-lg bg-ash-800 text-gray-200 text-sm border border-ash-700"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-4 py-2 rounded-lg bg-amber-500 text-gray-950 font-bold text-sm"
            >
              Next: Out of Action
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Skull className="w-5 h-5 text-rose-400" />
                Step 3: Out of Action Roller (1d6: 2+ Pass, 1 Fail -&gt; Battle Scar)
              </h2>
              {match.launch_tower_challenge && (
                <p className="text-xs text-amber-300 mt-0.5">
                  Launch Tower Challenge active: if Attacker loses, destroyed Attacker units auto-fail and surviving Attacker units must test.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={rollOooForAll}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-rose-500 hover:bg-rose-400 text-gray-950 font-bold text-xs"
            >
              <Dices className="w-4 h-4" />
              Roll All Out of Action Tests
            </button>
          </div>

          <div className="space-y-2">
            {computedUnitPreview
              .filter((c) => c.needsOooTest)
              .map((item) => (
                <div
                  key={item.unit.id}
                  className="p-3 rounded-lg bg-ash-800 border border-ash-700 flex items-center justify-between text-xs"
                >
                  <div>
                    <strong className="text-white">
                      {item.unit.custom_name || item.unit.name}
                    </strong>{" "}
                    <span className="text-gray-400">
                      ({item.isDestroyed ? "Destroyed" : "Surviving Launch Tower Attacker"})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.autoFailedByLaunchTower ? (
                      <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-500/40 font-bold">
                        AUTO-FAIL (Launch Tower)
                      </span>
                    ) : (
                      <span className="font-mono text-amber-300">
                        Roll: {item.rollValue ?? "—"}
                      </span>
                    )}
                    {item.failedOoo && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-semibold">
                        Battle Scar
                      </span>
                    )}
                  </div>
                </div>
              ))}
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-ash-800 text-gray-200 text-sm border border-ash-700"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="px-4 py-2 rounded-lg bg-amber-500 text-gray-950 font-bold text-sm"
            >
              Next: RP & Comms Payout
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-400" />
            Step 4: Victor, Requisition Points & Comms Center Bonus
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Battle Victor
              </label>
              <select
                value={winnerSide}
                onChange={(e) => setWinnerSide(e.target.value as "attacker" | "defender")}
                className="w-full rounded bg-ash-800 border border-ash-700 p-2 text-xs text-white"
              >
                <option value="attacker">
                  Attacker: {match.attacker_name} ({match.attacker_alliance})
                </option>
                <option value="defender">
                  Defender: {match.defender_name} ({match.defender_alliance})
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                RP Spent Immediately (Optional)
              </label>
              <input
                type="number"
                min={0}
                value={rpSpent}
                onChange={(e) => setRpSpent(Math.max(0, Number(e.target.value)))}
                className="w-full rounded bg-ash-800 border border-ash-700 p-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded bg-ash-800 border border-ash-700">
              <div className="font-bold text-amber-300">{match.attacker_name}</div>
              <div className="text-gray-200 mt-1">
                RP Earned: <strong>+{attackerRpGain} RP</strong>
                {campaignState.comms_center_owner === match.attacker_alliance &&
                  " (includes Comms Center check)"}
              </div>
            </div>
            <div className="p-3 rounded bg-ash-800 border border-ash-700">
              <div className="font-bold text-sky-300">{match.defender_name}</div>
              <div className="text-gray-200 mt-1">
                RP Earned: <strong>+{defenderRpGain} RP</strong>
                {campaignState.comms_center_owner === match.defender_alliance &&
                  " (includes Comms Center check)"}
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-4 py-2 rounded-lg bg-ash-800 text-gray-200 text-sm border border-ash-700"
            >
              Back
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinalize}
              className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold text-sm disabled:opacity-50"
            >
              {submitting ? "Saving Crusade Updates..." : "Save & Generate Summary"}
            </button>
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">
                Step 5: Post-Battle Summary & Export
              </h2>
              {appliedDone && (
                <p className="text-xs text-emerald-300">
                  All XP, ranks, Battle Honours, Relics, Battle Scars, and RP updates saved.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(summaryText);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs sm:text-sm"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied!" : "Copy Summary"}
            </button>
          </div>

          <pre className="p-4 rounded-lg bg-ash-950 border border-ash-700 text-xs font-mono text-gray-200 whitespace-pre-wrap">
            {summaryText}
          </pre>
        </div>
      )}
    </div>
  );
}
