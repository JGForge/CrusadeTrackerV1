"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Award, Sparkles, CheckCircle, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CrusadeForce,
  CrusadeUnit,
  FactionCrusadeEntry,
  HonourOrRelic,
  MatchRecord,
} from "@/types/crusade";
import { getRankForXp, unitMatchesFilter } from "@/lib/crusadeRules";

export default function PostBattlePage() {
  const params = useParams<{ matchCode: string }>();
  const matchCode = params.matchCode;
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState(1);
  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [attacker, setAttacker] = useState<CrusadeForce | null>(null);
  const [defender, setDefender] = useState<CrusadeForce | null>(null);
  const [attackerUnits, setAttackerUnits] = useState<CrusadeUnit[]>([]);
  const [defenderUnits, setDefenderUnits] = useState<CrusadeUnit[]>([]);

  const [attackerMfgId, setAttackerMfgId] = useState("");
  const [defenderMfgId, setDefenderMfgId] = useState("");
  const [agendaXpMap, setAgendaXpMap] = useState<Record<string, number>>({});

  const [honourCatalogue, setHonourCatalogue] = useState<FactionCrusadeEntry[]>([]);
  const [modalUnit, setModalUnit] = useState<{ unit: CrusadeUnit; force: CrusadeForce } | null>(null);
  const [selectedAwards, setSelectedAwards] = useState<Record<string, HonourOrRelic>>({});

  const [victorId, setVictorId] = useState("");
  const [attackerRpSpent, setAttackerRpSpent] = useState(0);
  const [defenderRpSpent, setDefenderRpSpent] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: mData } = await supabase
        .from("matches")
        .select("*")
        .eq("match_code", matchCode)
        .single();

      if (!mData) return;
      const typedMatch = mData as MatchRecord;
      setMatch(typedMatch);

      const [{ data: attF }, { data: defF }, { data: attU }, { data: defU }, { data: catData }] =
        await Promise.all([
          supabase.from("crusade_forces").select("*").eq("id", typedMatch.attacker_force_id).single(),
          supabase.from("crusade_forces").select("*").eq("id", typedMatch.defender_force_id).single(),
          supabase.from("crusade_units").select("*").eq("force_id", typedMatch.attacker_force_id),
          supabase.from("crusade_units").select("*").eq("force_id", typedMatch.defender_force_id),
          supabase
            .from("faction_crusade_entries")
            .select("*")
            .in("entry_type", ["Battle Honour", "Crusade Relic"]),
        ]);

      if (attF) {
        setAttacker(attF as CrusadeForce);
        setVictorId(attF.id);
      }
      if (defF) setDefender(defF as CrusadeForce);
      if (attU) {
        setAttackerUnits(attU as CrusadeUnit[]);
        if (attU[0]) setAttackerMfgId(attU[0].id);
      }
      if (defU) {
        setDefenderUnits(defU as CrusadeUnit[]);
        if (defU[0]) setDefenderMfgId(defU[0].id);
      }
      if (catData) setHonourCatalogue(catData as FactionCrusadeEntry[]);
    }
    load();
  }, [matchCode, supabase]);

  if (!match || !attacker || !defender) {
    return <div className="text-sm text-zinc-400">Loading post-battle data...</div>;
  }

  const calcEarnedXp = (unit: CrusadeUnit, isMfg: boolean) => {
    const live = match.unit_live_state?.[unit.id] || { warp: 0, kills: 0, destroyed: false };
    const survivedXp = live.destroyed ? 0 : 1;
    const killXp = Math.floor((live.kills || 0) / 3);
    const mfgXp = isMfg ? 3 : 0;
    const agXp = agendaXpMap[unit.id] || 0;
    return survivedXp + killXp + mfgXp + agXp;
  };

  const getApplicableOptions = (unit: CrusadeUnit, force: CrusadeForce) => {
    return honourCatalogue.filter(
      (entry) =>
        (entry.faction === "Core Armageddon" ||
          entry.faction.toLowerCase() === force.faction.toLowerCase()) &&
        unitMatchesFilter(unit, entry.unit_filter)
    );
  };

  const handleFinalizeCrusade = async () => {
    setSaving(true);

    const updateArmyUnits = async (units: CrusadeUnit[], mfgId: string) => {
      for (const u of units) {
        const earned = calcEarnedXp(u, u.id === mfgId);
        const newXp = (u.xp || 0) + earned;
        const newRank = getRankForXp(newXp);
        const live = match.unit_live_state?.[u.id] || { warp: 0, kills: 0, destroyed: false };
        const newAward = selectedAwards[u.id];

        const nextHonours = [...(u.battle_honours || [])];
        if (newAward) nextHonours.push(newAward);

        const nextCp = (u.crusade_points || 0) + (newAward ? newAward.cp_value : 0);

        await supabase
          .from("crusade_units")
          .update({
            xp: newXp,
            rank: newRank,
            kills: (u.kills || 0) + (live.kills || 0),
            battles_survived: (u.battles_survived || 0) + (live.destroyed ? 0 : 1),
            battle_honours: nextHonours,
            crusade_points: nextCp,
          })
          .eq("id", u.id);
      }
    };

    await updateArmyUnits(attackerUnits, attackerMfgId);
    await updateArmyUnits(defenderUnits, defenderMfgId);

    const attWon = victorId === attacker.id;
    const defWon = victorId === defender.id;
    const attRpGain = attWon ? 2 : 1;
    const defRpGain = defWon ? 2 : 1;

    await Promise.all([
      supabase
        .from("crusade_forces")
        .update({
          rp_bank: Math.max(0, attacker.rp_bank + attRpGain - attackerRpSpent),
          wins: attacker.wins + (attWon ? 1 : 0),
          losses: attacker.losses + (attWon ? 0 : 1),
          battles_played: attacker.battles_played + 1,
        })
        .eq("id", attacker.id),
      supabase
        .from("crusade_forces")
        .update({
          rp_bank: Math.max(0, defender.rp_bank + defRpGain - defenderRpSpent),
          wins: defender.wins + (defWon ? 1 : 0),
          losses: defender.losses + (defWon ? 0 : 1),
          battles_played: defender.battles_played + 1,
        })
        .eq("id", defender.id),
      supabase
        .from("matches")
        .update({
          status: "completed",
          victor_force_id: victorId,
          completed_at: new Date().toISOString(),
        })
        .eq("id", match.id),
    ]);

    setSaving(false);
    router.push("/");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 1, label: "1. XP, Marked for Greatness & Agendas" },
          { id: 2, label: "2. Rank-Ups & Relic Pop-Up" },
          { id: 3, label: "3. RP & Battle Payout" },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border ${
              step === s.id
                ? "bg-amber-500 text-zinc-950 border-amber-400"
                : "bg-[#14171f] text-zinc-300 border-zinc-800"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-5">
          <div>
            <h1 className="text-lg font-bold text-zinc-100">
              Step 1: XP, Per-Player Marked for Greatness (+3 XP) & Declared Agendas
            </h1>
            <p className="text-xs text-zinc-400">
              Surviving units gain +1 XP; each player selects 1 unit in their army for Marked for Greatness (+3 XP).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-900/90 border border-amber-500/30 rounded-xl p-3.5 space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Declared Attacker Agendas — {attacker.name}
              </h2>
              {(match.attacker_agendas || []).length === 0 ? (
                <p className="text-xs text-zinc-500">No agendas declared for Attacker.</p>
              ) : (
                match.attacker_agendas.map((ag) => (
                  <div key={ag.id} className="bg-zinc-950 border border-zinc-800 rounded-lg p-2.5">
                    <div className="text-xs font-bold text-zinc-100">{ag.title}</div>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{ag.description}</p>
                  </div>
                ))
              )}
            </div>

            <div className="bg-zinc-900/90 border border-sky-500/30 rounded-xl p-3.5 space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Declared Defender Agendas — {defender.name}
              </h2>
              {(match.defender_agendas || []).length === 0 ? (
                <p className="text-xs text-zinc-500">No agendas declared for Defender.</p>
              ) : (
                match.defender_agendas.map((ag) => (
                  <div key={ag.id} className="bg-zinc-950 border border-zinc-800 rounded-lg p-2.5">
                    <div className="text-xs font-bold text-zinc-100">{ag.title}</div>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{ag.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-amber-400 mb-1">
                  {attacker.name} — Marked for Greatness (+3 XP)
                </label>
                <select
                  value={attackerMfgId}
                  onChange={(e) => setAttackerMfgId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-zinc-100"
                >
                  {attackerUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                {attackerUnits.map((u) => {
                  const earned = calcEarnedXp(u, u.id === attackerMfgId);
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between bg-zinc-950/80 border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-zinc-100">{u.name}</span>
                      <div className="flex items-center gap-2">
                        <label className="text-zinc-400">Agenda XP:</label>
                        <input
                          type="number"
                          min={0}
                          value={agendaXpMap[u.id] || 0}
                          onChange={(e) =>
                            setAgendaXpMap({ ...agendaXpMap, [u.id]: Number(e.target.value) })
                          }
                          className="w-14 px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-right"
                        />
                        <span className="text-amber-400 font-bold">+{earned} XP</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-sky-400 mb-1">
                  {defender.name} — Marked for Greatness (+3 XP)
                </label>
                <select
                  value={defenderMfgId}
                  onChange={(e) => setDefenderMfgId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-zinc-100"
                >
                  {defenderUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                {defenderUnits.map((u) => {
                  const earned = calcEarnedXp(u, u.id === defenderMfgId);
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between bg-zinc-950/80 border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-zinc-100">{u.name}</span>
                      <div className="flex items-center gap-2">
                        <label className="text-zinc-400">Agenda XP:</label>
                        <input
                          type="number"
                          min={0}
                          value={agendaXpMap[u.id] || 0}
                          onChange={(e) =>
                            setAgendaXpMap({ ...agendaXpMap, [u.id]: Number(e.target.value) })
                          }
                          className="w-14 px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-right"
                        />
                        <span className="text-sky-400 font-bold">+{earned} XP</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm"
            >
              Next: Rank-Ups & Relic
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-zinc-100">
              Step 2: Rank Advancements & Contextual Battle Honour / Relic Selector
            </h2>
          </div>

          {[
            { force: attacker, units: attackerUnits, mfgId: attackerMfgId },
            { force: defender, units: defenderUnits, mfgId: defenderMfgId },
          ].map(({ force, units, mfgId }) => (
            <div key={force.id} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                {force.name} ({force.faction})
              </h3>
              {units.map((u) => {
                const newXp = (u.xp || 0) + calcEarnedXp(u, u.id === mfgId);
                const nextRank = getRankForXp(newXp);
                const rankedUp = nextRank !== u.rank;
                const chosen = selectedAwards[u.id];

                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800 rounded-lg p-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-zinc-100">{u.name}</span>{" "}
                      <span className="text-zinc-400">({u.unit_type})</span> • {u.rank} →{" "}
                      <span className={rankedUp ? "text-emerald-400 font-bold" : "text-zinc-200"}>
                        {nextRank}
                      </span>
                      {chosen && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          Selected: {chosen.title} (+{chosen.cp_value} CP)
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setModalUnit({ unit: u, force })}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{chosen ? "Change Honour / Relic" : "Select Honour / Relic"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded-lg bg-zinc-800 text-zinc-200 text-sm font-semibold"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm"
            >
              Next: RP & Battle Payout
            </button>
          </div>
        </div>
      )}

      {modalUnit && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#14171f] border border-amber-500/40 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-zinc-100">
                  Battle Honours & Relics — {modalUnit.unit.name}
                </h3>
                <p className="text-xs text-zinc-400">
                  Filtered for <span className="text-amber-300">{modalUnit.force.faction}</span> &{" "}
                  <span className="text-zinc-200">{modalUnit.unit.unit_type}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalUnit(null)}
                className="p-1 text-zinc-400 hover:text-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {getApplicableOptions(modalUnit.unit, modalUnit.force).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedAwards({
                      ...selectedAwards,
                      [modalUnit.unit.id]: {
                        title: opt.title,
                        description: opt.description,
                        cp_value: modalUnit.unit.is_titanic ? 2 : opt.cp_bonus || 1,
                      },
                    });
                    setModalUnit(null);
                  }}
                  className="w-full text-left p-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-amber-500/40 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300">{opt.title}</span>
                    <span className="text-[11px] text-zinc-400">
                      {opt.entry_type} • +{modalUnit.unit.is_titanic ? 2 : opt.cp_bonus || 1} CP
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">{opt.description}</p>
                </button>
              ))}

              {getApplicableOptions(modalUnit.unit, modalUnit.force).length === 0 && (
                <p className="text-xs text-zinc-400">
                  No matching Battle Honours or Relics seeded yet for this faction/unit type. Add entries in Admin DB.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-5">
          <h2 className="text-lg font-bold text-zinc-100">
            Step 3: Battle Victor & Requisition Points (Both Armies)
          </h2>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">Battle Victor</label>
            <select
              value={victorId}
              onChange={(e) => setVictorId(e.target.value)}
              className="w-full max-w-md px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm"
            >
              <option value={attacker.id}>
                Attacker: {attacker.name} ({attacker.alliance})
              </option>
              <option value={defender.id}>
                Defender: {defender.name} ({defender.alliance})
              </option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-900/90 border border-amber-500/30 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-amber-400">{attacker.name}</span>
                <span className="text-xs font-semibold text-zinc-200">
                  RP Earned: +{victorId === attacker.id ? 2 : 1} RP (Bank: {attacker.rp_bank} RP)
                </span>
              </div>
              <label className="block text-xs text-zinc-400">
                RP Spent Immediately by {attacker.name}
              </label>
              <input
                type="number"
                min={0}
                max={attacker.rp_bank + (victorId === attacker.id ? 2 : 1)}
                value={attackerRpSpent}
                onChange={(e) => setAttackerRpSpent(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm"
              />
            </div>

            <div className="bg-zinc-900/90 border border-sky-500/30 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-sky-400">{defender.name}</span>
                <span className="text-xs font-semibold text-zinc-200">
                  RP Earned: +{victorId === defender.id ? 2 : 1} RP (Bank: {defender.rp_bank} RP)
                </span>
              </div>
              <label className="block text-xs text-zinc-400">
                RP Spent Immediately by {defender.name}
              </label>
              <input
                type="number"
                min={0}
                max={defender.rp_bank + (victorId === defender.id ? 2 : 1)}
                value={defenderRpSpent}
                onChange={(e) => setDefenderRpSpent(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-zinc-800 text-zinc-200 text-sm font-semibold"
            >
              Back
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleFinalizeCrusade}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm"
            >
              <CheckCircle className="w-4 h-4" />
              <span>{saving ? "Saving Crusade Updates..." : "Commit & Finish Battle"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
