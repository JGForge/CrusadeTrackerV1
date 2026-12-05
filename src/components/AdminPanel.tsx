"use client";

import React, { useState } from "react";
import { Shield, Plus, Trash2, Save } from "lucide-react";
import {
  Alliance,
  CampaignState,
  MissionRecord,
  Profile,
} from "@/types/crusade";

interface AdminPanelProps {
  profile: Profile | null;
  campaignState: CampaignState;
  missions: MissionRecord[];
  onRefreshData: () => Promise<void>;
}

export default function AdminPanel({
  profile,
  campaignState,
  missions,
  onRefreshData,
}: AdminPanelProps) {
  const [currentPhase, setCurrentPhase] = useState<number>(campaignState.current_phase);
  const [finalConflict, setFinalConflict] = useState<boolean>(
    campaignState.final_conflict_active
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

  const [mPhase, setMPhase] = useState<number>(1);
  const [mTable, setMTable] = useState<MissionRecord["table_type"]>("Symmetrical");
  const [mCode, setMCode] = useState<string>("11");
  const [mName, setMName] = useState<string>("");
  const [mLayout, setMLayout] = useState<string>("");
  const [mBriefing, setMBriefing] = useState<string>("");

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!profile?.is_admin) {
    return (
      <div className="rounded-xl bg-ash-900 border border-ash-700 p-8 text-center text-sm text-gray-400">
        Admin DB mutations are restricted exclusively to the pre-linked campaign organizer Discord account.
      </div>
    );
  }

  const callAdminApi = async (action: string, payload: Record<string, unknown>) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Admin request failed.");
      }
      await onRefreshData();
      setStatusMsg("Saved changes directly to Supabase PostgreSQL.");
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const alliances: Alliance[] = ["Gatebreakers", "Marauders", "Desecrators"];

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-ash-900 border border-amber-500/40 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold text-white">
              Exclusive Admin Database Editor
            </h2>
            <p className="text-xs text-gray-400">
              Authenticated as {profile.display_name} (Discord ID: {profile.discord_id}).
            </p>
          </div>
        </div>
        {statusMsg && (
          <span className="text-xs px-3 py-1 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/40">
            {statusMsg}
          </span>
        )}
      </div>

      <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
          Campaign Phase & Special Tile Ownership
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-gray-300 mb-1">Active Phase (1-4)</label>
            <select
              value={currentPhase}
              onChange={(e) => setCurrentPhase(Number(e.target.value))}
              className="w-full rounded bg-ash-800 border border-ash-700 p-2 text-white"
            >
              <option value={1}>Phase 1 (500 pts)</option>
              <option value={2}>Phase 2 (1000 pts)</option>
              <option value={3}>Phase 3 (1500 pts)</option>
              <option value={4}>Phase 4 (2000 pts)</option>
            </select>
          </div>

          <label className="flex items-center gap-2 pt-5 text-gray-200 cursor-pointer">
            <input
              type="checkbox"
              checked={finalConflict}
              onChange={(e) => setFinalConflict(e.target.checked)}
              className="accent-amber-500"
            />
            Final Conflict Active (3000 pts)
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            { label: "Munitorium Owner", val: munitoriumOwner, set: setMunitoriumOwner },
            { label: "Comms Center Owner", val: commsOwner, set: setCommsOwner },
            { label: "Launch Tower Owner", val: launchTowerOwner, set: setLaunchTowerOwner },
            { label: "Crash Landing Owner", val: crashLandingOwner, set: setCrashLandingOwner },
          ].map((item) => (
            <div key={item.label}>
              <label className="block text-gray-300 mb-1">{item.label}</label>
              <select
                value={item.val}
                onChange={(e) => item.set(e.target.value)}
                className="w-full rounded bg-ash-800 border border-ash-700 p-2 text-white"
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

        <button
          type="button"
          disabled={saving}
          onClick={() =>
            callAdminApi("update_campaign_state", {
              campaign_name: campaignState.campaign_name,
              current_phase: currentPhase,
              final_conflict_active: finalConflict,
              munitorium_owner: munitoriumOwner || null,
              comms_center_owner: commsOwner || null,
              launch_tower_owner: launchTowerOwner || null,
              crash_landing_owner: crashLandingOwner || null,
              hellscape_rules: hellscapeRules,
              agendas,
            })
          }
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs sm:text-sm"
        >
          <Save className="w-4 h-4" />
          Save Campaign State
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Hellscape Rules</h3>
            <button
              type="button"
              onClick={() =>
                setHellscapeRules((prev) => [
                  ...prev,
                  {
                    id: `hs-${Date.now()}`,
                    title: "New Hellscape Rule",
                    effect: "Describe hazard effect.",
                  },
                ])
              }
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-ash-800 text-xs text-amber-300 border border-ash-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add Rule
            </button>
          </div>
          {hellscapeRules.map((rule, idx) => (
            <div key={rule.id} className="p-3 rounded bg-ash-800 border border-ash-700 space-y-2 text-xs">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={rule.title}
                  onChange={(e) => {
                    const copy = [...hellscapeRules];
                    copy[idx] = { ...copy[idx], title: e.target.value };
                    setHellscapeRules(copy);
                  }}
                  className="flex-1 rounded bg-ash-900 border border-ash-700 px-2 py-1 text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setHellscapeRules((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="p-1 text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={2}
                value={rule.effect}
                onChange={(e) => {
                  const copy = [...hellscapeRules];
                  copy[idx] = { ...copy[idx], effect: e.target.value };
                  setHellscapeRules(copy);
                }}
                className="w-full rounded bg-ash-900 border border-ash-700 px-2 py-1 text-gray-200"
              />
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Campaign Agendas</h3>
            <button
              type="button"
              onClick={() =>
                setAgendas((prev) => [
                  ...prev,
                  {
                    id: `ag-${Date.now()}`,
                    name: "New Agenda",
                    xpReward: 2,
                    description: "Agenda objective.",
                  },
                ])
              }
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-ash-800 text-xs text-amber-300 border border-ash-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add Agenda
            </button>
          </div>
          {agendas.map((ag, idx) => (
            <div key={ag.id} className="p-3 rounded bg-ash-800 border border-ash-700 space-y-2 text-xs">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ag.name}
                  onChange={(e) => {
                    const copy = [...agendas];
                    copy[idx] = { ...copy[idx], name: e.target.value };
                    setAgendas(copy);
                  }}
                  className="flex-1 rounded bg-ash-900 border border-ash-700 px-2 py-1 text-white"
                />
                <input
                  type="number"
                  min={1}
                  value={ag.xpReward}
                  onChange={(e) => {
                    const copy = [...agendas];
                    copy[idx] = { ...copy[idx], xpReward: Number(e.target.value) };
                    setAgendas(copy);
                  }}
                  className="w-16 rounded bg-ash-900 border border-ash-700 px-2 py-1 text-white"
                />
                <button
                  type="button"
                  onClick={() => setAgendas((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1 text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={ag.description}
                onChange={(e) => {
                  const copy = [...agendas];
                  copy[idx] = { ...copy[idx], description: e.target.value };
                  setAgendas(copy);
                }}
                className="w-full rounded bg-ash-900 border border-ash-700 px-2 py-1 text-gray-200"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
          Missions & Roll Tables ({missions.length})
        </h3>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!mName.trim() || !mLayout.trim()) return;
            await callAdminApi("create_mission", {
              phase: mPhase,
              table_type: mTable,
              roll_code: mCode,
              name: mName.trim(),
              layout: mLayout.trim(),
              briefing: mBriefing.trim(),
            });
            setMName("");
            setMLayout("");
            setMBriefing("");
          }}
          className="grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs"
        >
          <select
            value={mPhase}
            onChange={(e) => setMPhase(Number(e.target.value))}
            className="rounded bg-ash-800 border border-ash-700 p-2 text-white"
          >
            <option value={1}>Phase 1</option>
            <option value={2}>Phase 2</option>
            <option value={3}>Phase 3</option>
            <option value={4}>Phase 4</option>
          </select>
          <select
            value={mTable}
            onChange={(e) =>
              setMTable(e.target.value as MissionRecord["table_type"])
            }
            className="rounded bg-ash-800 border border-ash-700 p-2 text-white"
          >
            <option value="Symmetrical">Symmetrical</option>
            <option value="Table A">Table A</option>
            <option value="Table B">Table B</option>
          </select>
          <input
            type="text"
            placeholder="Code (e.g. 11)"
            value={mCode}
            onChange={(e) => setMCode(e.target.value)}
            className="rounded bg-ash-800 border border-ash-700 p-2 text-white"
          />
          <input
            type="text"
            placeholder="Mission Name"
            value={mName}
            onChange={(e) => setMName(e.target.value)}
            className="rounded bg-ash-800 border border-ash-700 p-2 text-white"
          />
          <input
            type="text"
            placeholder="Layout"
            value={mLayout}
            onChange={(e) => setMLayout(e.target.value)}
            className="rounded bg-ash-800 border border-ash-700 p-2 text-white"
          />
          <button
            type="submit"
            className="rounded bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold p-2"
          >
            Add Mission
          </button>
        </form>

        <div className="max-h-72 overflow-y-auto space-y-1.5 text-xs">
          {missions.map((m) => (
            <div
              key={m.id}
              className="p-2.5 rounded bg-ash-800 border border-ash-700 flex items-center justify-between gap-2"
            >
              <div>
                <strong className="text-white">{m.name}</strong>{" "}
                <span className="text-amber-300">
                  [P{m.phase} • {m.table_type} • {m.roll_code}]
                </span>{" "}
                <span className="text-gray-400">— {m.layout}</span>
              </div>
              <button
                type="button"
                onClick={() => callAdminApi("delete_mission", { id: m.id })}
                className="p-1 text-rose-400 hover:text-rose-300"
                title="Delete Mission"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
