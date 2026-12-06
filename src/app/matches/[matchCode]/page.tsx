"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Users, CheckCircle2, Copy, Shield, Skull, Plus, Minus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useViewMode } from "@/context/ViewModeContext";
import { CrusadeForce, CrusadeUnit, LiveUnitTracker, MatchRecord } from "@/types/crusade";

export default function LiveMatchPage() {
  const params = useParams<{ matchCode: string }>();
  const matchCode = params.matchCode;
  const router = useRouter();
  const supabase = createClient();
  const { profile } = useViewMode();

  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [attacker, setAttacker] = useState<CrusadeForce | null>(null);
  const [defender, setDefender] = useState<CrusadeForce | null>(null);
  const [attackerUnits, setAttackerUnits] = useState<CrusadeUnit[]>([]);
  const [defenderUnits, setDefenderUnits] = useState<CrusadeUnit[]>([]);
  const [copied, setCopied] = useState(false);

  const loadMatch = useCallback(async () => {
    const { data: mData } = await supabase
      .from("matches")
      .select("*")
      .eq("match_code", matchCode)
      .single();

    if (!mData) return;

    if (mData.status === "completed") {
      router.replace("/matches/setup");
      return;
    }

    const typedMatch = mData as MatchRecord;
    setMatch(typedMatch);

    const [{ data: attF }, { data: defF }, { data: attU }, { data: defU }] = await Promise.all([
      supabase.from("crusade_forces").select("*").eq("id", typedMatch.attacker_force_id).single(),
      supabase.from("crusade_forces").select("*").eq("id", typedMatch.defender_force_id).single(),
      supabase.from("crusade_units").select("*").eq("force_id", typedMatch.attacker_force_id),
      supabase.from("crusade_units").select("*").eq("force_id", typedMatch.defender_force_id),
    ]);

    if (attF) setAttacker(attF as CrusadeForce);
    if (defF) setDefender(defF as CrusadeForce);
    if (attU) setAttackerUnits(attU as CrusadeUnit[]);
    if (defU) setDefenderUnits(defU as CrusadeUnit[]);
  }, [matchCode, router, supabase]);

  useEffect(() => {
    loadMatch();

    const channel = supabase
      .channel(`match-${matchCode}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "matches",
          filter: `match_code=eq.${matchCode}`,
        },
        (payload) => {
          const updated = payload.new as MatchRecord;
          if (updated.status === "completed") {
            router.replace("/matches/setup");
          } else {
            setMatch(updated);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadMatch, matchCode, router, supabase]);

  const persistMatchPatch = async (patch: Partial<MatchRecord>) => {
    if (!match) return;
    const optimistic = { ...match, ...patch };
    setMatch(optimistic);
    await supabase.from("matches").update(patch).eq("id", match.id);
  };

  const updateUnitTracker = async (
    unit: CrusadeUnit,
    delta: Partial<LiveUnitTracker>,
    logMsg?: string
  ) => {
    if (!match) return;
    const prev = match.unit_live_state?.[unit.id] || { warp: 0, kills: 0, destroyed: false };
    const next: LiveUnitTracker = {
      warp: Math.max(0, prev.warp + (delta.warp || 0)),
      kills: Math.max(0, prev.kills + (delta.kills || 0)),
      destroyed: delta.destroyed !== undefined ? delta.destroyed : prev.destroyed,
    };

    const nextState = {
      ...(match.unit_live_state || {}),
      [unit.id]: next,
    };
    const nextLog = logMsg ? [...(match.battle_log || []), logMsg] : match.battle_log || [];

    await persistMatchPatch({
      unit_live_state: nextState,
      battle_log: nextLog,
    });
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!match || !attacker || !defender) {
    return <div className="text-sm text-zinc-400">Loading match {matchCode}...</div>;
  }

  const attackerTotal = match.attacker_primary + match.attacker_secondary;
  const defenderTotal = match.defender_primary + match.defender_secondary;

  const isAttackerOwner =
    profile && (attacker.user_id === profile.id || attacker.owner_id === profile.id);
  const isDefenderOwner =
    profile && (defender.user_id === profile.id || defender.owner_id === profile.id);

  const showAttackerSection = match.hotseat_enabled || isAttackerOwner || !isDefenderOwner;
  const showDefenderSection = match.hotseat_enabled || isDefenderOwner || !isAttackerOwner;

  const renderUnitList = (title: string, badgeColor: string, units: CrusadeUnit[]) => (
    <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
        <div className="flex items-center gap-2">
          <Shield className={`w-4 h-4 ${badgeColor}`} />
          <h3 className="text-sm sm:text-base font-bold text-zinc-100">{title}</h3>
        </div>
        <span className="text-xs text-zinc-400">{units.length} units</span>
      </div>

      <div className="space-y-2">
        {units.map((u) => {
          const st = match.unit_live_state?.[u.id] || { warp: 0, kills: 0, destroyed: false };
          return (
            <div
              key={u.id}
              className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border ${
                st.destroyed
                  ? "bg-rose-950/20 border-rose-900/50 opacity-75"
                  : "bg-zinc-900/90 border-zinc-800"
              }`}
            >
              <div>
                <div className="text-sm font-bold text-zinc-100">
                  {u.name} {st.destroyed && <span className="text-xs text-rose-400">(Destroyed)</span>}
                </div>
                <div className="text-xs text-zinc-400">Kills: {st.kills}</div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs">
                  <span className="text-purple-300 font-semibold">Warp: {st.warp}</span>
                  <button
                    type="button"
                    onClick={() => updateUnitTracker(u, { warp: -1 })}
                    className="p-0.5 hover:text-amber-400"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateUnitTracker(u, { warp: 1 })}
                    className="p-0.5 hover:text-amber-400"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateUnitTracker(u, { kills: 1 }, `${u.name} scored +1 Kill.`)
                  }
                  className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold"
                >
                  +1 Kill
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateUnitTracker(
                      u,
                      { destroyed: !st.destroyed },
                      `${u.name} marked ${!st.destroyed ? "Destroyed" : "Active"}.`
                    )
                  }
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold border ${
                    st.destroyed
                      ? "bg-zinc-800 text-zinc-200 border-zinc-600"
                      : "bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30"
                  }`}
                >
                  <Skull className="w-3.5 h-3.5" />
                  <span>{st.destroyed ? "Restore" : "Mark Destroyed"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-zinc-100">
              {match.mission_snapshot?.title || "Live Engagement"}
            </h1>
            <button
              type="button"
              onClick={copyShareLink}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-xs font-mono text-amber-300 hover:border-amber-400"
              title="Copy shareable live match URL"
            >
              <span>{match.match_code}</span>
              <Copy className="w-3 h-3" />
              {copied && <span className="text-[10px] text-emerald-400 ml-1">Copied!</span>}
            </button>
          </div>
          {match.mission_snapshot?.layout_name && (
            <p className="text-xs text-zinc-400 mt-0.5">{match.mission_snapshot.layout_name}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => persistMatchPatch({ hotseat_enabled: !match.hotseat_enabled })}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition ${
              match.hotseat_enabled
                ? "bg-amber-500 text-zinc-950 border-amber-400"
                : "bg-zinc-900 text-emerald-300 border-emerald-500/40"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>
              {match.hotseat_enabled
                ? "Single-Device Hotseat Mode: ON"
                : "Two-Device Live Sync: ON"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => router.push(`/matches/${match.match_code}/post-battle`)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>End Battle & Resolve</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#14171f] border border-amber-500/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase text-amber-400">Attacker</span>
              <h2 className="text-lg font-bold text-zinc-100">{attacker.name}</h2>
            </div>
            <div className="text-right">
              <div className="text-2xl font-extrabold text-zinc-100">
                {attackerTotal} <span className="text-xs font-normal text-zinc-400">/ 100 VP</span>
              </div>
              <div className="inline-flex items-center gap-1.5 mt-1 bg-zinc-900 border border-zinc-800 rounded-md px-2 py-0.5">
                <span className="text-xs font-bold text-amber-400">{match.attacker_cp} CP</span>
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ attacker_cp: Math.max(0, match.attacker_cp - 1) })
                  }
                  className="p-0.5 text-zinc-400 hover:text-zinc-100"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => persistMatchPatch({ attacker_cp: match.attacker_cp + 1 })}
                  className="p-0.5 text-zinc-400 hover:text-zinc-100"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs">
              <span>Primary: {match.attacker_primary}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ attacker_primary: Math.max(0, match.attacker_primary - 5) })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ attacker_primary: match.attacker_primary + 5 })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs">
              <span>Secondary: {match.attacker_secondary}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({
                      attacker_secondary: Math.max(0, match.attacker_secondary - 5),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ attacker_secondary: match.attacker_secondary + 5 })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#14171f] border border-sky-500/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase text-sky-400">Defender</span>
              <h2 className="text-lg font-bold text-zinc-100">{defender.name}</h2>
            </div>
            <div className="text-right">
              <div className="text-2xl font-extrabold text-zinc-100">
                {defenderTotal} <span className="text-xs font-normal text-zinc-400">/ 100 VP</span>
              </div>
              <div className="inline-flex items-center gap-1.5 mt-1 bg-zinc-900 border border-zinc-800 rounded-md px-2 py-0.5">
                <span className="text-xs font-bold text-sky-400">{match.defender_cp} CP</span>
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ defender_cp: Math.max(0, match.defender_cp - 1) })
                  }
                  className="p-0.5 text-zinc-400 hover:text-zinc-100"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => persistMatchPatch({ defender_cp: match.defender_cp + 1 })}
                  className="p-0.5 text-zinc-400 hover:text-zinc-100"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs">
              <span>Primary: {match.defender_primary}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ defender_primary: Math.max(0, match.defender_primary - 5) })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ defender_primary: match.defender_primary + 5 })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs">
              <span>Secondary: {match.defender_secondary}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({
                      defender_secondary: Math.max(0, match.defender_secondary - 5),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistMatchPatch({ defender_secondary: match.defender_secondary + 5 })
                  }
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {showAttackerSection &&
            renderUnitList(`Attacker Units — ${attacker.name}`, "text-amber-400", attackerUnits)}
          {showDefenderSection &&
            renderUnitList(`Defender Units — ${defender.name}`, "text-sky-400", defenderUnits)}
        </div>

        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-4 space-y-2.5 h-fit">
          <h3 className="text-sm font-bold text-zinc-100">Battle Event Log</h3>
          <div className="space-y-1.5 max-h-96 overflow-y-auto text-xs text-zinc-400">
            {(match.battle_log || []).map((entry, idx) => (
              <div key={idx} className="p-2 rounded bg-zinc-900/80 border border-zinc-800">
                {entry}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
