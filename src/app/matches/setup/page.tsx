"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dices, Play, Image as ImageIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CrusadeForce, FactionCrusadeEntry, MissionRecord } from "@/types/crusade";
import { generateMatchCode, getActivePointsLimit, PHASE_OPTIONS } from "@/lib/crusadeRules";

export default function MatchSetupPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState(1);
  const [phase, setPhase] = useState(1);
  const [pointsCap, setPointsCap] = useState(getActivePointsLimit(1));
  const [forces, setForces] = useState<CrusadeForce[]>([]);
  const [attackerId, setAttackerId] = useState("");
  const [defenderId, setDefenderId] = useState("");

  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [rolledMission, setRolledMission] = useState<MissionRecord | null>(null);
  const [rollLog, setRollLog] = useState("");

  const [allAgendas, setAllAgendas] = useState<FactionCrusadeEntry[]>([]);
  const [attackerAgendas, setAttackerAgendas] = useState<FactionCrusadeEntry[]>([]);
  const [defenderAgendas, setDefenderAgendas] = useState<FactionCrusadeEntry[]>([]);
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    async function load() {
      const [{ data: fData }, { data: mData }, { data: aData }, { data: csData }] =
        await Promise.all([
          supabase.from("crusade_forces").select("*").order("name"),
          supabase.from("missions").select("*").order("table_name").order("mission_number"),
          supabase.from("faction_crusade_entries").select("*").eq("entry_type", "Agenda"),
          supabase.from("campaign_state").select("current_phase, final_conflict_active").eq("id", 1).maybeSingle(),
        ]);

      if (fData && fData.length > 0) {
        setForces(fData as CrusadeForce[]);
        setAttackerId(fData[0].id);
        setDefenderId(fData[1]?.id || fData[0].id);
      }
      if (mData) setMissions(mData as MissionRecord[]);
      if (aData) setAllAgendas(aData as FactionCrusadeEntry[]);
      if (csData?.current_phase) {
        const p = Number(csData.current_phase);
        setPhase(p);
        setPointsCap(getActivePointsLimit(p, !!csData.final_conflict_active));
      }
    }
    load();
  }, [supabase]);

  const handleRollMission = () => {
    const eligible = missions.filter((m) => (m.allowed_phases || [1, 2, 3, 4]).includes(phase));
    if (eligible.length === 0) {
      setRollLog(`No missions configured for Phase ${phase}. Add missions in Admin DB.`);
      return;
    }
    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    setRolledMission(chosen);
    setRollLog(
      `Phase ${phase} Roll -> ${chosen.table_name} #${chosen.mission_number}: ${chosen.title}`
    );
  };

  const toggleAgenda = (
    list: FactionCrusadeEntry[],
    setter: React.Dispatch<React.SetStateAction<FactionCrusadeEntry[]>>,
    agenda: FactionCrusadeEntry
  ) => {
    const exists = list.some((a) => a.id === agenda.id);
    if (exists) {
      setter(list.filter((a) => a.id !== agenda.id));
    } else if (list.length < 2) {
      setter([...list, agenda]);
    }
  };

  const handleStartLiveBattle = async () => {
    if (!attackerId || !defenderId) return;
    setLaunching(true);
    const matchCode = generateMatchCode();

    const { error } = await supabase.from("matches").insert({
      match_code: matchCode,
      status: "live",
      phase,
      points_cap: pointsCap,
      attacker_force_id: attackerId,
      defender_force_id: defenderId,
      mission_id: rolledMission?.id || null,
      mission_snapshot: rolledMission,
      attacker_agendas: attackerAgendas,
      defender_agendas: defenderAgendas,
      hotseat_enabled: true,
      battle_log: [
        `Battle started on ${rolledMission?.title || "Standard Engagement"} (Code: ${matchCode}).`,
      ],
    });

    setLaunching(false);
    if (!error) {
      router.push(`/matches/${matchCode}`);
    }
  };

  const attackerForce = forces.find((f) => f.id === attackerId);
  const defenderForce = forces.find((f) => f.id === defenderId);

  /** Bonus agendas tied to an active Oathsworn Campaign (not always available). */
  const isOathswornBonusAgenda = (a: FactionCrusadeEntry) => {
    const blob = `${a.title} ${a.description} ${a.unit_filter}`.toLowerCase();
    if (blob.includes("oathsworn")) return true;
    if (blob.includes("bonus agenda")) return true;
    // Known SW / SM Oathsworn bonus titles from our seed pack
    const bonusTitles = [
      "an audacious boast",
      "circling wolves",
      "a worthy trophy",
      "a glorious death",
      "oath of moment focus",
      "honour the chapter",
    ];
    return bonusTitles.includes(a.title.toLowerCase());
  };

  const factionMatchesForce = (agendaFaction: string, forceFaction: string) => {
    const af = agendaFaction.toLowerCase();
    const f = forceFaction.toLowerCase();
    if (af === "core armageddon") return true;
    if (af === f) return true;
    if (
      (f.includes("space marine") ||
        f.includes("adeptus astartes") ||
        f.includes("ultramarine") ||
        f.includes("blood angel") ||
        f.includes("dark angel") ||
        f.includes("imperial fist") ||
        f.includes("iron hand") ||
        f.includes("raven guard") ||
        f.includes("salamanders") ||
        f.includes("white scar")) &&
      (af === "adeptus astartes" || af === "space marines")
    ) {
      return true;
    }
    if (f.includes("space wolf") && (af === "space wolves" || af === "adeptus astartes")) return true;
    if (f.includes("custod") && af.includes("custod")) return true;
    if (af.includes(f) || f.includes(af)) return true;
    return false;
  };

  const filterAgendasForForce = (force?: CrusadeForce) => {
    if (!force) return allAgendas.filter((a) => a.faction === "Core Armageddon");

    const oathswornActive =
      !!force.oathsworn_campaign &&
      (force.oathsworn_campaign.status === "active" ||
        force.oathsworn_campaign.status === "completed");

    return allAgendas.filter((a) => {
      // Never offer catalog-only narrative types as selectable agendas
      if (a.entry_type === "Oathsworn Campaign" || a.entry_type === "Endeavour Imperative") {
        return false;
      }
      if (a.entry_type !== "Agenda") return false;

      if (!factionMatchesForce(a.faction, force.faction)) return false;

      // Oathsworn bonus agendas only while that force has an active (or just-completed) campaign
      if (isOathswornBonusAgenda(a) && !oathswornActive) return false;

      return true;
    });
  };

  // Drop selected agendas that are no longer legal for the chosen force
  useEffect(() => {
    const allowedA = new Set(filterAgendasForForce(attackerForce).map((a) => a.id));
    setAttackerAgendas((prev) => prev.filter((a) => allowedA.has(a.id)));
  }, [attackerId, allAgendas, forces]);

  useEffect(() => {
    const allowedD = new Set(filterAgendasForForce(defenderForce).map((a) => a.id));
    setDefenderAgendas((prev) => prev.filter((a) => allowedD.has(a.id)));
  }, [defenderId, allAgendas, forces]);


  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 1, label: "1. Roles & Forces" },
          { id: 2, label: "2. Mission Roller" },
          { id: 3, label: "3. Declare Agendas" },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border transition ${
              step === s.id
                ? "bg-amber-500 text-zinc-950 border-amber-400"
                : "bg-[#14171f] text-zinc-300 border-zinc-800 hover:bg-zinc-800"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-4">
          <h1 className="text-lg font-bold text-zinc-100">1. Match Roles & Campaign Phase</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">Campaign Phase</label>
              <select
                value={phase}
                onChange={(e) => {
                  const p = Number(e.target.value);
                  setPhase(p);
                  setPointsCap(getActivePointsLimit(p));
                }}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm"
              >
                {PHASE_OPTIONS.map((opt) => (
                  <option key={opt.phase} value={opt.phase}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">Points Cap</label>
              <input
                type="number"
                value={pointsCap}
                onChange={(e) => setPointsCap(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-amber-400 mb-1">Attacker Force</label>
              <select
                value={attackerId}
                onChange={(e) => setAttackerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm"
              >
                {forces.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.faction} — {f.alliance})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-sky-400 mb-1">Defender Force</label>
              <select
                value={defenderId}
                onChange={(e) => setDefenderId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm"
              >
                {forces.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.faction} — {f.alliance})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm"
            >
              Next: Mission Roller
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-zinc-100">Phase {phase} Mission Roller</h2>
              <p className="text-xs text-zinc-400">
                Rolls from missions enabled for Phase {phase} and displays the deployment layout.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRollMission}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm"
            >
              <Dices className="w-4 h-4" />
              <span>Roll Armageddon Mission</span>
            </button>
          </div>

          {rolledMission && (
            <div className="bg-zinc-900/90 border border-amber-500/40 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-amber-400">
                    {rolledMission.title}{" "}
                    <span className="text-xs text-zinc-300 font-normal">
                      ({rolledMission.table_name} • #{rolledMission.mission_number})
                    </span>
                  </h3>
                  {rolledMission.layout_name && (
                    <p className="text-xs font-semibold text-zinc-200 mt-0.5">
                      Layout: {rolledMission.layout_name}
                    </p>
                  )}
                </div>
              </div>

              {rolledMission.briefing && (
                <p className="text-xs text-zinc-300 leading-relaxed">{rolledMission.briefing}</p>
              )}

              {rolledMission.layout_image_url ? (
                <div className="rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rolledMission.layout_image_url}
                    alt={`${rolledMission.title} Deployment Layout`}
                    className="w-full max-h-[460px] object-contain mx-auto"
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-zinc-700 p-6 text-center text-xs text-zinc-400 flex flex-col items-center gap-1.5">
                  <ImageIcon className="w-5 h-5 text-zinc-500" />
                  <span>No layout image attached to this mission yet. Add an image URL in Admin DB.</span>
                </div>
              )}

              {rollLog && (
                <pre className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-300 whitespace-pre-wrap">
                  {rollLog}
                </pre>
              )}
            </div>
          )}

          <div className="flex justify-between">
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
              Next: Declare Agendas
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-zinc-100">Declare Agendas (Mission Scoring)</h2>
            <p className="text-xs text-zinc-400">
              Each player selects up to 2 Agendas from Core Armageddon or their Faction-Specific Crusade Agendas.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-amber-400">
                Attacker Agendas — {attackerForce?.name} ({attackerAgendas.length}/2)
              </h3>
              <p className="text-[10px] text-zinc-500">
                Core Armageddon + faction
                {attackerForce?.oathsworn_campaign &&
                (attackerForce.oathsworn_campaign.status === "active" ||
                  attackerForce.oathsworn_campaign.status === "completed")
                  ? " · Oathsworn bonus unlocked"
                  : " · Oathsworn bonus locked (activate on Force sheet)"}
              </p>
              {filterAgendasForForce(attackerForce).map((ag) => {
                const checked = attackerAgendas.some((a) => a.id === ag.id);
                const oathBonus = isOathswornBonusAgenda(ag);
                return (
                  <label
                    key={ag.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                      checked
                        ? "bg-amber-500/15 border-amber-500/50"
                        : "bg-zinc-950/60 border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAgenda(attackerAgendas, setAttackerAgendas, ag)}
                      className="mt-1"
                    />
                    <div>
                      <div className="text-xs font-bold text-zinc-100">
                        {ag.title}{" "}
                        <span className="text-[10px] text-amber-300 font-normal">[{ag.faction}]</span>
                        {oathBonus && (
                          <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30">
                            OATHSWORN
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">{ag.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-sky-400">
                Defender Agendas — {defenderForce?.name} ({defenderAgendas.length}/2)
              </h3>
              <p className="text-[10px] text-zinc-500">
                Core Armageddon + faction
                {defenderForce?.oathsworn_campaign &&
                (defenderForce.oathsworn_campaign.status === "active" ||
                  defenderForce.oathsworn_campaign.status === "completed")
                  ? " · Oathsworn bonus unlocked"
                  : " · Oathsworn bonus locked (activate on Force sheet)"}
              </p>
              {filterAgendasForForce(defenderForce).map((ag) => {
                const checked = defenderAgendas.some((a) => a.id === ag.id);
                const oathBonus = isOathswornBonusAgenda(ag);
                return (
                  <label
                    key={ag.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                      checked
                        ? "bg-sky-500/15 border-sky-500/50"
                        : "bg-zinc-950/60 border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAgenda(defenderAgendas, setDefenderAgendas, ag)}
                      className="mt-1"
                    />
                    <div>
                      <div className="text-xs font-bold text-zinc-100">
                        {ag.title}{" "}
                        <span className="text-[10px] text-sky-300 font-normal">[{ag.faction}]</span>
                        {oathBonus && (
                          <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30">
                            OATHSWORN
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">{ag.description}</p>
                    </div>
                  </label>
                );
              })}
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
              disabled={launching}
              onClick={handleStartLiveBattle}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm"
            >
              <Play className="w-4 h-4" />
              <span>{launching ? "Creating Match..." : "Start Live Battle"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
