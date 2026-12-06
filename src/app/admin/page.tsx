"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Map, BookOpen, ShieldAlert, Flame, Upload, FileJson } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useViewMode } from "@/context/ViewModeContext";
import { FactionCrusadeEntry, MissionRecord } from "@/types/crusade";
import { getActivePointsLimit, PHASE_OPTIONS } from "@/lib/crusadeRules";

export default function AdminDbPage() {
  const supabase = createClient();
  const { effectiveAdmin, loading } = useViewMode();

  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [tableName, setTableName] = useState("Table A");
  const [missionNumber, setMissionNumber] = useState("11");
  const [title, setTitle] = useState("");
  const [layoutName, setLayoutName] = useState("");
  const [layoutImageUrl, setLayoutImageUrl] = useState("");
  const [briefing, setBriefing] = useState("");
  const [allowedPhases, setAllowedPhases] = useState<number[]>([1, 2, 3, 4]);

  const [entries, setEntries] = useState<FactionCrusadeEntry[]>([]);
  const [entryFaction, setEntryFaction] = useState("Core Armageddon");
  const [entryType, setEntryType] = useState<FactionCrusadeEntry["entry_type"]>("Agenda");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryUnitFilter, setEntryUnitFilter] = useState("Any");
  const [entryCpBonus, setEntryCpBonus] = useState(1);
  const [entryDesc, setEntryDesc] = useState("");

  const [campaignPhase, setCampaignPhase] = useState(1);
  const [finalConflict, setFinalConflict] = useState(false);
  const [campaignName, setCampaignName] = useState("Armageddon Crusade — 11th Edition");
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [campaignMsg, setCampaignMsg] = useState<string | null>(null);

  const [agendaImportJson, setAgendaImportJson] = useState("");
  const [missionImportJson, setMissionImportJson] = useState("");
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const loadAll = useCallback(async () => {
    const [{ data: mData }, { data: eData }, { data: csData }] = await Promise.all([
      supabase.from("missions").select("*").order("table_name").order("mission_number"),
      supabase.from("faction_crusade_entries").select("*").order("faction").order("entry_type"),
      supabase
        .from("campaign_state")
        .select("campaign_name, current_phase, final_conflict_active")
        .eq("id", 1)
        .maybeSingle(),
    ]);
    if (mData) setMissions(mData as MissionRecord[]);
    if (eData) setEntries(eData as FactionCrusadeEntry[]);
    if (csData) {
      if (csData.campaign_name) setCampaignName(csData.campaign_name);
      if (csData.current_phase) setCampaignPhase(Number(csData.current_phase));
      setFinalConflict(!!csData.final_conflict_active);
    }
  }, [supabase]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (loading) return <div className="text-sm text-zinc-400">Checking permissions...</div>;

  if (!effectiveAdmin) {
    return (
      <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-6 text-center space-y-2">
        <ShieldAlert className="w-6 h-6 text-amber-400 mx-auto" />
        <h1 className="text-base font-bold text-zinc-100">Admin View Disabled or Unauthorized</h1>
        <p className="text-xs text-zinc-400">
          Turn on <span className="text-amber-300 font-semibold">Admin View</span> in the top bar if you are an admin.
        </p>
      </div>
    );
  }

  const togglePhase = (p: number) => {
    setAllowedPhases((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p].sort()
    );
  };

  const handleAddMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await supabase.from("missions").insert({
      table_name: tableName,
      mission_number: missionNumber.trim(),
      title: title.trim(),
      layout_name: layoutName.trim() || null,
      layout_image_url: layoutImageUrl.trim() || null,
      briefing: briefing.trim() || null,
      allowed_phases: allowedPhases.length > 0 ? allowedPhases : [1, 2, 3, 4],
    });
    setTitle("");
    setLayoutName("");
    setLayoutImageUrl("");
    setBriefing("");
    loadAll();
  };

  const handleDeleteMission = async (id: string) => {
    await supabase.from("missions").delete().eq("id", id);
    loadAll();
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryTitle.trim() || !entryDesc.trim()) return;
    await supabase.from("faction_crusade_entries").insert({
      faction: entryFaction.trim(),
      entry_type: entryType,
      title: entryTitle.trim(),
      unit_filter: entryUnitFilter,
      cp_bonus: entryCpBonus,
      description: entryDesc.trim(),
    });
    setEntryTitle("");
    setEntryDesc("");
    loadAll();
  };

  const handleDeleteEntry = async (id: string) => {
    await supabase.from("faction_crusade_entries").delete().eq("id", id);
    loadAll();
  };

  const handleImportAgendasJson = async () => {
    if (!agendaImportJson.trim()) {
      setBulkMsg("Paste agendas JSON first.");
      return;
    }
    setBulkBusy(true);
    setBulkMsg(null);
    try {
      const parsed = JSON.parse(agendaImportJson);
      const entries = Array.isArray(parsed) ? parsed : parsed.entries;
      if (!Array.isArray(entries) || entries.length === 0) {
        throw new Error("Expected { entries: [...] } or a bare array.");
      }
      const rows = entries.map((e: Record<string, unknown>) => ({
        faction: String(e.faction || "Core Armageddon"),
        entry_type: String(e.entry_type || "Agenda"),
        title: String(e.title || "").trim(),
        unit_filter: String(e.unit_filter || "Any"),
        cp_bonus: Number(e.cp_bonus ?? 0),
        description: String(e.description || ""),
      })).filter((r: { title: string }) => r.title);
      if (rows.length === 0) throw new Error("No valid entries with titles.");
      const { error } = await supabase.from("faction_crusade_entries").insert(rows);
      if (error) throw error;
      setBulkMsg(`Imported ${rows.length} crusade entries (agendas/rules).`);
      setAgendaImportJson("");
      loadAll();
    } catch (err: unknown) {
      setBulkMsg(err instanceof Error ? err.message : "Agenda import failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleImportMissionsJson = async () => {
    if (!missionImportJson.trim()) {
      setBulkMsg("Paste missions JSON first.");
      return;
    }
    setBulkBusy(true);
    setBulkMsg(null);
    try {
      const parsed = JSON.parse(missionImportJson);
      const list = Array.isArray(parsed) ? parsed : parsed.missions;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error("Expected { missions: [...] } or a bare array.");
      }
      const rows = list.map((m: Record<string, unknown>) => {
        const phases = Array.isArray(m.allowed_phases)
          ? m.allowed_phases.map(Number)
          : m.phase
            ? [Number(m.phase)]
            : [1, 2, 3, 4];
        return {
          table_name: String(m.table_name || m.table_type || "Table A"),
          mission_number: String(m.mission_number || m.roll_code || "11"),
          title: String(m.title || m.name || "Untitled Mission"),
          layout_name: m.layout_name != null ? String(m.layout_name) : m.layout != null ? String(m.layout) : null,
          layout_image_url: m.layout_image_url != null ? String(m.layout_image_url) : null,
          briefing: m.briefing != null ? String(m.briefing) : null,
          allowed_phases: phases,
        };
      });
      const { error } = await supabase.from("missions").insert(rows);
      if (error) throw error;
      setBulkMsg(`Imported ${rows.length} missions.`);
      setMissionImportJson("");
      loadAll();
    } catch (err: unknown) {
      setBulkMsg(err instanceof Error ? err.message : "Mission import failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const groupedMissions = missions.reduce<Record<string, MissionRecord[]>>((acc, m) => {
    const key = m.table_name || "Table A";
    acc[key] = acc[key] || [];
    acc[key].push(m);
    return acc;
  }, {});

  const handleSaveCampaignState = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCampaign(true);
    setCampaignMsg(null);
    const { error } = await supabase.from("campaign_state").upsert({
      id: 1,
      campaign_name: campaignName.trim() || "Armageddon Crusade — 11th Edition",
      current_phase: campaignPhase,
      final_conflict_active: finalConflict,
      updated_at: new Date().toISOString(),
    });
    setSavingCampaign(false);
    if (error) {
      setCampaignMsg(
        error.message.includes("relation") || error.code === "42P01"
          ? "campaign_state table missing — run supabase/schema_v2_1_campaign_state.sql in Supabase."
          : error.message
      );
    } else {
      setCampaignMsg(
        `Saved. Active cap: ${getActivePointsLimit(campaignPhase, finalConflict)} pts.`
      );
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <Flame className="w-5 h-5 text-amber-400" />
          <div>
            <h1 className="text-lg font-bold text-zinc-100">Campaign Phase & Final Conflict</h1>
            <p className="text-xs text-zinc-400">
              Global defaults used by Match Setup. Tile ownership still lives on campaign_tiles.
            </p>
          </div>
        </div>
        <form onSubmit={handleSaveCampaignState} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Campaign Name</label>
            <input
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Current Phase</label>
            <select
              value={campaignPhase}
              onChange={(e) => setCampaignPhase(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
            >
              {PHASE_OPTIONS.map((opt) => (
                <option key={opt.phase} value={opt.phase}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={finalConflict}
                onChange={(e) => setFinalConflict(e.target.checked)}
                className="rounded border-zinc-600"
              />
              Final Conflict (3000 pts)
            </label>
            <button
              type="submit"
              disabled={savingCampaign}
              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs"
            >
              {savingCampaign ? "Saving…" : "Save Campaign State"}
            </button>
          </div>
        </form>
        {campaignMsg && (
          <p className="text-xs text-amber-300 border border-amber-500/30 bg-amber-500/10 rounded-lg px-3 py-2">
            {campaignMsg}
          </p>
        )}
      </section>

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <Map className="w-5 h-5 text-amber-400" />
          <div>
            <h1 className="text-lg font-bold text-zinc-100">Mission Tables & Deployment Layouts</h1>
            <p className="text-xs text-zinc-400">
              Assign each mission to a Table, Number, allowed Campaign Phases, and Deployment Layout image.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddMission} className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Add Mission to Table
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Mission Table</label>
              <select
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
              >
                <option value="Table A">Table A (Symmetrical)</option>
                <option value="Table B">Table B (Asymmetrical)</option>
                <option value="Phase 1 Table">Phase 1 Table</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Mission Number / Code</label>
              <input
                type="text"
                placeholder="e.g. 11, 13, 22"
                value={missionNumber}
                onChange={(e) => setMissionNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Mission Title</label>
              <input
                type="text"
                placeholder="e.g. Breakout"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Layout Name</label>
              <input
                type="text"
                placeholder="e.g. Asymmetrical Layout 2"
                value={layoutName}
                onChange={(e) => setLayoutName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Layout Image URL (Displayed in Mission Roller)
              </label>
              <input
                type="url"
                placeholder="https://.../deployment-map.png"
                value={layoutImageUrl}
                onChange={(e) => setLayoutImageUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Allowed Campaign Phases
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                {[1, 2, 3, 4].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePhase(p)}
                    className={`px-3 py-1 rounded-md text-xs font-bold border ${
                      allowedPhases.includes(p)
                        ? "bg-amber-500 text-zinc-950 border-amber-400"
                        : "bg-zinc-950 text-zinc-400 border-zinc-700"
                    }`}
                  >
                    Phase {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Mission Briefing</label>
            <textarea
              rows={2}
              placeholder="Primary mission rules, special deployment rules, and victory conditions..."
              value={briefing}
              onChange={(e) => setBriefing(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Save Mission</span>
            </button>
          </div>
        </form>

        <div className="space-y-4">
          {Object.entries(groupedMissions).map(([tbl, rows]) => (
            <div key={tbl} className="border border-zinc-800 rounded-xl overflow-hidden">
              <div className="bg-zinc-900 px-4 py-2.5 flex items-center justify-between">
                <h3 className="text-sm font-bold text-amber-400">{tbl}</h3>
                <span className="text-xs text-zinc-400">{rows.length} missions</span>
              </div>
              <div className="divide-y divide-zinc-800/80">
                {rows.map((m) => (
                  <div key={m.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/60">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-zinc-800 font-mono text-xs font-bold text-amber-300">
                          #{m.mission_number}
                        </span>
                        <span className="font-bold text-sm text-zinc-100">{m.title}</span>
                        <span className="text-[11px] text-zinc-400">
                          Phases: {(m.allowed_phases || []).join(", ")}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400">
                        {m.layout_name || "No layout title"}{" "}
                        {m.layout_image_url ? "• Image Attached" : "• No Image URL"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMission(m.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                      title="Delete Mission"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <Upload className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-lg font-bold text-zinc-100">Bulk JSON Import</h2>
            <p className="text-xs text-zinc-400">
              Paste seed files from <code className="text-amber-300">/seed/*.json</code> or your own packs.
              Format docs are in those files&apos; <code className="text-zinc-300">format</code> field.
            </p>
          </div>
        </div>
        {bulkMsg && (
          <p className="text-xs text-amber-300 border border-amber-500/30 bg-amber-500/10 rounded-lg px-3 py-2">
            {bulkMsg}
          </p>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <FileJson className="w-3.5 h-3.5" /> Agendas / Crusade Entries
            </h3>
            <textarea
              rows={8}
              value={agendaImportJson}
              onChange={(e) => setAgendaImportJson(e.target.value)}
              placeholder='{"format":"armageddon-crusade-tracker-agendas-v1","entries":[{"faction":"Core Armageddon","entry_type":"Agenda","title":"...","unit_filter":"Any","cp_bonus":0,"description":"..."}]}'
              className="w-full p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-200"
            />
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleImportAgendasJson}
              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold text-xs"
            >
              {bulkBusy ? "Importing…" : "Import Agendas JSON"}
            </button>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
              <FileJson className="w-3.5 h-3.5" /> Missions
            </h3>
            <textarea
              rows={8}
              value={missionImportJson}
              onChange={(e) => setMissionImportJson(e.target.value)}
              placeholder='{"format":"armageddon-crusade-tracker-missions-v1","missions":[{"table_name":"Symmetrical","mission_number":"11","title":"...","layout_name":"...","briefing":"...","allowed_phases":[1]}]}'
              className="w-full p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-200"
            />
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleImportMissionsJson}
              className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-zinc-950 font-bold text-xs"
            >
              {bulkBusy ? "Importing…" : "Import Missions JSON"}
            </button>
          </div>
        </div>
      </section>

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
          <BookOpen className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-lg font-bold text-zinc-100">
              Faction-Specific Crusade Rules, Agendas, Honours & Relics
            </h2>
            <p className="text-xs text-zinc-400">
              Populates Force sheets, Match Setup Agendas, and the Post-Battle Rank-Up & Relic pop-up modal.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddEntry} className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Faction</label>
              <input
                type="text"
                placeholder="Core Armageddon or Space Wolves"
                value={entryFaction}
                onChange={(e) => setEntryFaction(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Category</label>
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as FactionCrusadeEntry["entry_type"])}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
              >
                <option value="Agenda">Agenda</option>
                <option value="Faction Rule">Faction Rule</option>
                <option value="Battle Honour">Battle Honour</option>
                <option value="Crusade Relic">Crusade Relic</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Title</label>
              <input
                type="text"
                placeholder="e.g. Saga of the Beastslayer"
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Unit Filter</label>
              <select
                value={entryUnitFilter}
                onChange={(e) => setEntryUnitFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
              >
                <option value="Any">Any Unit</option>
                <option value="Character">Character</option>
                <option value="Infantry">Infantry</option>
                <option value="Mounted">Mounted</option>
                <option value="Vehicle">Vehicle</option>
                <option value="Monster">Monster</option>
                <option value="Titanic">Titanic</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Crusade Points</label>
              <input
                type="number"
                min={0}
                value={entryCpBonus}
                onChange={(e) => setEntryCpBonus(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
              />
            </div>
          </div>

          <textarea
            rows={2}
            placeholder="Full rules text..."
            value={entryDesc}
            onChange={(e) => setEntryDesc(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
            required
          />

          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Add Entry</span>
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {entries.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 p-3 rounded-lg bg-zinc-900/90 border border-zinc-800"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-amber-300">{item.title}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                    {item.faction} • {item.entry_type} • {item.unit_filter}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">{item.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteEntry(item.id)}
                className="p-1 text-rose-400 hover:bg-rose-500/15 rounded"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
