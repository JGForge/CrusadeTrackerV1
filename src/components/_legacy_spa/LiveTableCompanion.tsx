"use client";

import React, { useEffect, useState } from "react";
import {
  Radio,
  Skull,
  Flame,
  Plus,
  Minus,
  CheckCircle,
  Users,
} from "lucide-react";
import { LiveUnitState, MatchLiveState, MatchRecord } from "@/types/crusade";
import {
  getVpCapForMode,
  isUnboundControlledByWarp,
} from "@/lib/crusadeRules";
import { createClient } from "@/utils/supabase/client";

interface LiveTableCompanionProps {
  match: MatchRecord | null;
  onSaveLiveState: (matchId: string, nextState: MatchLiveState) => Promise<void>;
  onProceedToPostBattle: (match: MatchRecord) => void;
}

export default function LiveTableCompanion({
  match,
  onSaveLiveState,
  onProceedToPostBattle,
}: LiveTableCompanionProps) {
  const [hotseatMode, setHotseatMode] = useState<boolean>(true);
  const [liveState, setLiveState] = useState<MatchLiveState | null>(
    match?.live_state ?? null
  );
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false);

  useEffect(() => {
    if (match?.live_state) {
      setLiveState(match.live_state);
    }
  }, [match]);

  useEffect(() => {
    if (!match?.id || hotseatMode) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`match-live-${match.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "matches",
          filter: `id=eq.${match.id}`,
        },
        (payload) => {
          const updatedRow = payload.new as MatchRecord;
          if (updatedRow?.live_state) {
            setLiveState(updatedRow.live_state);
          }
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [match?.id, hotseatMode]);

  if (!match || !liveState) {
    return (
      <div className="rounded-xl bg-ash-900 border border-ash-700 p-8 text-center text-sm text-gray-400">
        No active match selected. Create or select a match from Campaign Overview or Match Setup.
      </div>
    );
  }

  const vpCap = getVpCapForMode(match.scoring_mode);

  const commitState = async (next: MatchLiveState, eventText?: string) => {
    const finalNext: MatchLiveState = eventText
      ? {
          ...next,
          eventLog: [
            {
              id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              round: next.battleRound,
              text: eventText,
              timestamp: new Date().toISOString(),
            },
            ...next.eventLog,
          ],
        }
      : next;

    setLiveState(finalNext);
    await onSaveLiveState(match.id, finalNext);
  };

  const adjustVP = (
    side: "attacker" | "defender",
    kind: "primary" | "secondary",
    delta: number
  ) => {
    const attP =
      side === "attacker" && kind === "primary"
        ? Math.max(0, liveState.attackerPrimaryVP + delta)
        : liveState.attackerPrimaryVP;
    const attS =
      side === "attacker" && kind === "secondary"
        ? Math.max(0, liveState.attackerSecondaryVP + delta)
        : liveState.attackerSecondaryVP;
    const defP =
      side === "defender" && kind === "primary"
        ? Math.max(0, liveState.defenderPrimaryVP + delta)
        : liveState.defenderPrimaryVP;
    const defS =
      side === "defender" && kind === "secondary"
        ? Math.max(0, liveState.defenderSecondaryVP + delta)
        : liveState.defenderSecondaryVP;

    const clampedAttP = Math.min(vpCap, attP);
    const clampedAttS = Math.min(Math.max(0, vpCap - clampedAttP), attS);
    const clampedDefP = Math.min(vpCap, defP);
    const clampedDefS = Math.min(Math.max(0, vpCap - clampedDefP), defS);

    commitState(
      {
        ...liveState,
        attackerPrimaryVP: clampedAttP,
        attackerSecondaryVP: clampedAttS,
        defenderPrimaryVP: clampedDefP,
        defenderSecondaryVP: clampedDefS,
      },
      `${side === "attacker" ? match.attacker_name : match.defender_name} ${kind} VP ${
        delta > 0 ? `+${delta}` : delta
      } (Cap ${vpCap})`
    );
  };

  const handleLogKill = (unitId: string) => {
    const current = liveState.unitStates[unitId];
    if (!current) return;
    const nextKills = current.killsInMatch + 1;
    const dealerOfDeathEarned = nextKills % 3 === 0;
    const updatedUnit: LiveUnitState = {
      ...current,
      killsInMatch: nextKills,
    };
    commitState(
      {
        ...liveState,
        unitStates: {
          ...liveState.unitStates,
          [unitId]: updatedUnit,
        },
      },
      `${current.name} destroyed an enemy unit (Total kills: ${nextKills})${
        dealerOfDeathEarned ? " — Dealer of Death (+1 XP earned)!" : ""
      }`
    );
  };

  const handleToggleDestroyed = (unitId: string) => {
    const current = liveState.unitStates[unitId];
    if (!current) return;
    const nextDestroyed = !current.destroyed;
    commitState(
      {
        ...liveState,
        unitStates: {
          ...liveState.unitStates,
          [unitId]: {
            ...current,
            destroyed: nextDestroyed,
          },
        },
      },
      `${current.name} marked as ${nextDestroyed ? "DESTROYED" : "ACTIVE"}.`
    );
  };

  const handleAdjustWarp = (unitId: string, delta: number) => {
    const current = liveState.unitStates[unitId];
    if (!current) return;
    const nextWarp = Math.max(0, current.warpCounters + delta);
    const controlled = isUnboundControlledByWarp(nextWarp);
    commitState(
      {
        ...liveState,
        unitStates: {
          ...liveState.unitStates,
          [unitId]: {
            ...current,
            warpCounters: nextWarp,
          },
        },
      },
      `${current.name} Warp Counters: ${nextWarp}${
        controlled ? " (Unbound Adversaries Control Active)" : ""
      }`
    );
  };

  const attackerTotalVP = liveState.attackerPrimaryVP + liveState.attackerSecondaryVP;
  const defenderTotalVP = liveState.defenderPrimaryVP + liveState.defenderSecondaryVP;
  const unitList = Object.values(liveState.unitStates ?? {});

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-ash-900 border border-ash-700 p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white">{match.mission_name}</h2>
            <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {match.scoring_mode} • Cap {vpCap} VP
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">{match.mission_layout}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHotseatMode((h) => !h)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              hotseatMode
                ? "bg-amber-500 text-gray-950 border-amber-400"
                : "bg-ash-800 text-gray-200 border-ash-700"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Single-Device Hotseat Mode: {hotseatMode ? "ON" : "OFF"}
          </button>

          {!hotseatMode && (
            <span className="flex items-center gap-1 text-xs text-emerald-300 px-2.5 py-1 rounded bg-emerald-950/50 border border-emerald-500/30">
              <Radio className="w-3.5 h-3.5" />
              {realtimeConnected ? "Realtime Synced" : "Connecting..."}
            </span>
          )}

          <button
            type="button"
            onClick={() => onProceedToPostBattle(match)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold text-xs sm:text-sm"
          >
            <CheckCircle className="w-4 h-4" />
            End Battle & Resolve
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
              Battle Round
            </div>
            <div className="text-3xl font-black text-amber-400 mt-1">
              Round {liveState.battleRound}
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button
              type="button"
              onClick={() =>
                commitState(
                  {
                    ...liveState,
                    battleRound: Math.max(1, liveState.battleRound - 1),
                  },
                  `Moved back to Battle Round ${Math.max(1, liveState.battleRound - 1)}`
                )
              }
              className="px-3 py-1.5 rounded bg-ash-800 border border-ash-700 text-xs font-semibold"
            >
              Prev Round
            </button>
            <button
              type="button"
              onClick={() =>
                commitState(
                  {
                    ...liveState,
                    battleRound: liveState.battleRound + 1,
                    attackerCP: liveState.attackerCP + 1,
                    defenderCP: liveState.defenderCP + 1,
                  },
                  `Advanced to Battle Round ${liveState.battleRound + 1} (+1 CP each)`
                )
              }
              className="px-3 py-1.5 rounded bg-amber-500 text-gray-950 text-xs font-bold"
            >
              Next Round (+1 CP)
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-ash-900 border border-ash-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                Attacker
              </span>
              <h3 className="text-base font-bold text-white">{match.attacker_name}</h3>
            </div>
            <div className="text-right">
              <div className="text-2xl font-black text-white">
                {attackerTotalVP} <span className="text-xs text-gray-400">/ {vpCap} VP</span>
              </div>
              <div className="text-xs text-amber-300 font-semibold">
                {liveState.attackerCP} CP
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded bg-ash-800 border border-ash-700 flex items-center justify-between">
              <span>Primary: <strong>{liveState.attackerPrimaryVP}</strong></span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => adjustVP("attacker", "primary", -1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustVP("attacker", "primary", 1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="p-2 rounded bg-ash-800 border border-ash-700 flex items-center justify-between">
              <span>Secondary: <strong>{liveState.attackerSecondaryVP}</strong></span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => adjustVP("attacker", "secondary", -1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustVP("attacker", "secondary", 1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-ash-900 border border-ash-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
                Defender
              </span>
              <h3 className="text-base font-bold text-white">{match.defender_name}</h3>
            </div>
            <div className="text-right">
              <div className="text-2xl font-black text-white">
                {defenderTotalVP} <span className="text-xs text-gray-400">/ {vpCap} VP</span>
              </div>
              <div className="text-xs text-sky-300 font-semibold">
                {liveState.defenderCP} CP
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded bg-ash-800 border border-ash-700 flex items-center justify-between">
              <span>Primary: <strong>{liveState.defenderPrimaryVP}</strong></span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => adjustVP("defender", "primary", -1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustVP("defender", "primary", 1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="p-2 rounded bg-ash-800 border border-ash-700 flex items-center justify-between">
              <span>Secondary: <strong>{liveState.defenderSecondaryVP}</strong></span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => adjustVP("defender", "secondary", -1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustVP("defender", "secondary", 1)}
                  className="p-1 rounded bg-ash-700"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-3">
          <h3 className="text-base font-bold text-white">
            Active Units — Warp Counters, Unbound Control & Kill Log
          </h3>
          {unitList.length === 0 ? (
            <p className="text-xs text-gray-400">
              No mustered unit IDs attached to this match. You can still track VP, CP, and rounds above.
            </p>
          ) : (
            <div className="space-y-2.5">
              {unitList.map((u) => {
                const unboundControlled =
                  u.isUnboundAdversary && isUnboundControlledByWarp(u.warpCounters);
                const dealerOfDeathCount = Math.floor(u.killsInMatch / 3);
                return (
                  <div
                    key={u.unitId}
                    className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
                      u.destroyed
                        ? "bg-rose-950/25 border-rose-500/40 opacity-75"
                        : "bg-ash-800 border-ash-700"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-white flex items-center gap-2">
                        {u.name}
                        {u.destroyed && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                            DESTROYED
                          </span>
                        )}
                        {u.isUnboundAdversary && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${
                              unboundControlled
                                ? "bg-purple-600/30 text-purple-200 border-purple-400 font-bold"
                                : "bg-ash-900 text-purple-300 border-purple-500/30"
                            }`}
                          >
                            {unboundControlled
                              ? "Unbound Adversary: WARP CONTROLLED"
                              : "Unbound Adversary"}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">
                        Kills: <strong className="text-white">{u.killsInMatch}</strong>
                        {dealerOfDeathCount > 0 && (
                          <span className="text-amber-300 ml-2">
                            • Dealer of Death: +{dealerOfDeathCount} XP
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <div className="flex items-center gap-1 px-2 py-1 rounded bg-ash-900 border border-ash-700">
                        <Flame className="w-3.5 h-3.5 text-purple-400" />
                        <span>Warp: <strong>{u.warpCounters}</strong></span>
                        <button
                          type="button"
                          onClick={() => handleAdjustWarp(u.unitId, -1)}
                          className="p-0.5 rounded bg-ash-800"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustWarp(u.unitId, 1)}
                          className="p-0.5 rounded bg-ash-800"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleLogKill(u.unitId)}
                        className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-semibold"
                      >
                        +1 Kill
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleDestroyed(u.unitId)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded border font-semibold ${
                          u.destroyed
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                            : "bg-rose-950/50 text-rose-300 border-rose-500/40"
                        }`}
                      >
                        <Skull className="w-3.5 h-3.5" />
                        {u.destroyed ? "Revive" : "Mark Destroyed"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-3">
          <h3 className="text-base font-bold text-white">Battle Event Log</h3>
          <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
            {liveState.eventLog.map((ev) => (
              <div
                key={ev.id}
                className="p-2.5 rounded bg-ash-800/80 border border-ash-700 text-gray-200"
              >
                <span className="text-amber-400 font-bold mr-1.5">[R{ev.round}]</span>
                {ev.text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
