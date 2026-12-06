"use client";

import React, { useState } from "react";
import { Alliance, CampaignState, MissionRecord, Profile } from "@/types/crusade";

interface AdminPanelProps {
  profile: Profile | null;
  campaignState: CampaignState;
  missions: MissionRecord[];
  onRefreshData?: () => Promise<void> | void;
}

export default function AdminPanel({
  profile,
  campaignState,
  missions,
  onRefreshData,
}: AdminPanelProps) {
  const [currentPhase, setCurrentPhase] = useState<number>(campaignState.current_phase ?? 1);
  const [finalConflict, setFinalConflict] = useState<boolean>(
    Boolean(campaignState.final_conflict_active)
  );
  const [munitoriumOwner, setMunitoriumOwner] = useState<string>(
    campaignState.munitorium_owner ?? ""
  );
  const [commsOwner, setCommsOwner] = useState<string>(
    campaignState.comms_center_owner ?? ""
  );
  const [launchTowerOwner, setLaunchTowerOwner] = useState<string>(
    campaignState.launch_tower_owner ?? ""
  );
  const [crashLandingOwner, setCrashLandingOwner] = useState<string>(
    campaignState.crash_landing_owner ?? ""
  );
  const [hellscapeRules, setHellscapeRules] = useState(
    campaignState.hellscape_rules ?? []
  );
  const [agendas, setAgendas] = useState(campaignState.agendas ?? []);
  const [statusMsg, setStatusMsg] = useState<string>("");

  const alliances: Alliance[] = ["Gatebreakers", "Marauders", "Desecrators"];

  if (!profile?.is_admin) {
    return (
      <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-6 text-xs text-zinc-400">
        Admin DB mutations are restricted to the campaign organizer.
      </div>
    );
  }

  const handleSave = async () => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table: "campaign_tiles",
        payload: {
          id: "phase_config",
          name: `Phase ${currentPhase}`,
          controlling_alliance: null,
          effect_text: `Final Conflict: ${finalConflict} | Munitorium: ${munitoriumOwner || "None"} | Comms: ${commsOwner || "None"} | Launch Tower: ${launchTowerOwner || "None"} | Crash Landing: ${crashLandingOwner || "None"} | Rules: ${hellscapeRules.length} | Agendas: ${agendas.length}`,
        },
      }),
    });
    if (res.ok && onRefreshData) {
      await onRefreshData();
      setStatusMsg("Saved campaign settings.");
    }
  };

  return (
    <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5 space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-zinc-100">
          Campaign State & Tile Editor ({missions.length} missions)
        </h2>
        {statusMsg && <span className="text-emerald-400">{statusMsg}</span>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-zinc-400 mb-1">Current Phase</label>
          <select
            value={currentPhase}
            onChange={(e) => setCurrentPhase(Number(e.target.value))}
            className="w-full rounded bg-zinc-950 border border-zinc-700 p-2 text-zinc-100"
          >
            <option value={1}>Phase 1</option>
            <option value={2}>Phase 2</option>
            <option value={3}>Phase 3</option>
            <option value={4}>Phase 4</option>
          </select>
        </div>

        <label className="flex items-center gap-2 pt-6 text-zinc-200">
          <input
            type="checkbox"
            checked={finalConflict}
            onChange={(e) => setFinalConflict(e.target.checked)}
          />
          Final Conflict Active
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Munitorium", val: munitoriumOwner, set: setMunitoriumOwner },
          { label: "Comms Center", val: commsOwner, set: setCommsOwner },
          { label: "Launch Tower", val: launchTowerOwner, set: setLaunchTowerOwner },
          { label: "Crash Landing", val: crashLandingOwner, set: setCrashLandingOwner },
        ].map((item) => (
          <div key={item.label}>
            <label className="block text-zinc-400 mb-1">{item.label}</label>
            <select
              value={item.val}
              onChange={(e) => item.set(e.target.value)}
              className="w-full rounded bg-zinc-950 border border-zinc-700 p-2 text-zinc-100"
            >
              <option value="">Unclaimed</option>
              {alliances.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setHellscapeRules([...hellscapeRules])}
          className="px-3 py-1.5 rounded bg-zinc-800 text-zinc-300"
        >
          Rules: {hellscapeRules.length}
        </button>
        <button
          type="button"
          onClick={() => setAgendas([...agendas])}
          className="px-3 py-1.5 rounded bg-zinc-800 text-zinc-300"
        >
          Agendas: {agendas.length}
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-1.5 rounded bg-amber-500 text-zinc-950 font-bold"
        >
          Save
        </button>
      </div>
    </div>
  );
}
