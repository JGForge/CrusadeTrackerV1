"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Map, BookOpen, ShieldAlert, Flame, Upload, FileJson, ChevronDown } from "lucide-react";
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
  const [narrativeImportJson, setNarrativeImportJson] = useState("");
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  /** Accordion: only the sections you open stay expanded */
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    campaign: true,
    missions: false,
    bulk: false,
    entries: false,
  });
  const toggleSection = (id: string) =>
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));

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

  const handleImportNarrativeJson = async () => {
    if (!narrativeImportJson.trim()) {
      setBulkMsg("Paste narrative JSON (Endeavors / Oathsworn) first.");
      return;
    }
    setBulkBusy(true);
    setBulkMsg(null);
    try {
      const parsed = JSON.parse(narrativeImportJson);
      const entries = Array.isArray(parsed) ? parsed : parsed.entries;
      if (!Array.isArray(entries) || entries.length === 0) {
        throw new Error("Expected { entries: [...] } or a bare array.");
      }
      const rows = entries.map((e: Record<string, unknown>) => ({
        faction: String(e.faction || "Adeptus Astartes"),
        entry_type: String(e.entry_type || "Oathsworn Campaign"),
        title: String(e.title || "").trim(),
        unit_filter: String(e.unit_filter || "Any"),
        cp_bonus: Number(e.cp_bonus ?? 0),
        description: String(e.description || ""),
      })).filter((r: { title: string }) => r.title);
      if (rows.length === 0) throw new Error("No valid narrative entries.");
      const { error } = await supabase.from("faction_crusade_entries").insert(rows);
      if (error) throw error;
      setBulkMsg(`Imported ${rows.length} narrative catalog entries (Endeavors / Oathsworn / bonus agendas).`);
      setNarrativeImportJson("");
      loadAll();
    } catch (err: unknown) {
      setBulkMsg(err instanceof Error ? err.message : "Narrative import failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const readFileInto = async (
    file: File | undefined,
    setter: (v: string) => void,
    label: string
  ) => {
    if (!file) return;
    const text = await file.text();
    setter(text);
    setBulkMsg(`Loaded ${label}: ${file.name} (${Math.round(text.length / 1024)} KB)`);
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
    <div className="space-y-4">
      <p className="text-xs text-zinc-500">
        Admin DB sections are collapsible — open only what you need.
      </p>

      {/* ——— Campaign ——— */}
      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-4 sm:p-5 space-y-4">
        <button
          type="button"
          onClick={() => toggleSection("campaign")}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-zinc-100">Campaign Phase & Final Conflict</h2>
              <p className="text-xs text-zinc-400">
                Global defaults for Match Setup. Active cap:{" "}
                {getActivePointsLimit(campaignPhase, finalConflict)} pts.
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform ${openSections.campaign ? "rotate-180" : ""}`}
          />
        </button>
        {openSections.campaign && (
          <div className="space-y-4 border-t border-zinc-800 pt-4">
            <form
              onSubmit={handleSaveCampaignState}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Campaign Name
                </label>
                <input
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Current Phase
                </label>
                <select
                  value={campaignPhase}
                  onChange={(e) => setCampaignPhase(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                >
                  {[1, 2, 3, 4].map((p) => (
                    <option key={p} value={p}>
                      Phase {p} ({[500, 1000, 1500, 2000][p - 1]} pts)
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
                  className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold text-xs"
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
          </div>
        )}
      </section>

      {/* ——— Missions ——— */}
      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-4 sm:p-5 space-y-4">
        <button
          type="button"
          onClick={() => toggleSection("missions")}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Map className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-zinc-100">Mission Tables & Deployment Layouts</h2>
              <p className="text-xs text-zinc-400">
                {missions.length} missions loaded · table, number, phases, layout image
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform ${openSections.missions ? "rotate-180" : ""}`}
          />
        </button>
        {openSections.missions && (
          <div className="space-y-4 border-t border-zinc-800 pt-4">
            <form
              onSubmit={handleAddMission}
              className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 space-y-3"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Add Mission
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Mission Table
                  </label>
                  <select
                    value={tableName}
                    onChange={(e) => setTableName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  >
                    <option value="Symmetrical">Symmetrical</option>
                    <option value="Table A">Table A</option>
                    <option value="Table B">Table B</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Mission Number / Roll Code
                  </label>
                  <input
                    value={missionNumber}
                    onChange={(e) => setMissionNumber(e.target.value)}
                    placeholder="11"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Title</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Layout Name
                  </label>
                  <input
                    value={layoutName}
                    onChange={(e) => setLayoutName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Layout Image URL
                  </label>
                  <input
                    value={layoutImageUrl}
                    onChange={(e) => setLayoutImageUrl(e.target.value)}
                    placeholder="https://…"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Briefing
                  </label>
                  <textarea
                    value={briefing}
                    onChange={(e) => setBriefing(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Allowed Campaign Phases
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {[1, 2, 3, 4].map((p) => (
                      <label key={p} className="inline-flex items-center gap-1.5 text-xs text-zinc-300">
                        <input
                          type="checkbox"
                          checked={allowedPhases.includes(p)}
                          onChange={() => togglePhase(p)}
                          className="rounded border-zinc-600"
                        />
                        Phase {p}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Mission
                  </button>
                </div>
              </div>
            </form>

            <div className="space-y-4">
              {Object.entries(groupedMissions).map(([table, list]) => (
                <div key={table}>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                    {table} ({list.length})
                  </h3>
                  <div className="space-y-2">
                    {list.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-start justify-between gap-3 bg-zinc-900/80 border border-zinc-800 rounded-lg p-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-100">
                            #{m.mission_number} {m.title}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            Phases: {(m.allowed_phases || []).join(", ") || "—"} ·{" "}
                            {m.layout_name || "No layout"}
                          </div>
                          {m.briefing && (
                            <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">{m.briefing}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteMission(m.id)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 shrink-0"
                          title="Delete Mission"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {missions.length === 0 && (
                <p className="text-xs text-zinc-500">No missions yet — use Bulk Import or add manually.</p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ——— Bulk JSON ——— */}
      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-4 sm:p-5 space-y-4">
        <button
          type="button"
          onClick={() => toggleSection("bulk")}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Upload className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-zinc-100">Bulk JSON Import</h2>
              <p className="text-xs text-zinc-400">
                File or paste · agendas, missions, endeavors / Oathsworn
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform ${openSections.bulk ? "rotate-180" : ""}`}
          />
        </button>
        {openSections.bulk && (
          <div className="space-y-4 border-t border-zinc-800 pt-4">
            {bulkMsg && (
              <p className="text-xs text-amber-300 border border-amber-500/30 bg-amber-500/10 rounded-lg px-3 py-2">
                {bulkMsg}
              </p>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <FileJson className="w-3.5 h-3.5" /> Agendas / Entries
                </h3>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-100 cursor-pointer hover:bg-zinc-700">
                  Choose .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) =>
                      readFileInto(e.target.files?.[0], setAgendaImportJson, "agendas")
                    }
                  />
                </label>
                <textarea
                  rows={7}
                  value={agendaImportJson}
                  onChange={(e) => setAgendaImportJson(e.target.value)}
                  placeholder='{"format":"armageddon-crusade-tracker-agendas-v1","entries":[...]}'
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
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-100 cursor-pointer hover:bg-zinc-700">
                  Choose .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) =>
                      readFileInto(e.target.files?.[0], setMissionImportJson, "missions")
                    }
                  />
                </label>
                <textarea
                  rows={7}
                  value={missionImportJson}
                  onChange={(e) => setMissionImportJson(e.target.value)}
                  placeholder='{"format":"armageddon-crusade-tracker-missions-v1","missions":[...]}'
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
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-400 flex items-center gap-1.5">
                  <FileJson className="w-3.5 h-3.5" /> Endeavors / Oathsworn
                </h3>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-100 cursor-pointer hover:bg-zinc-700">
                  Choose .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) =>
                      readFileInto(e.target.files?.[0], setNarrativeImportJson, "narrative")
                    }
                  />
                </label>
                <textarea
                  rows={7}
                  value={narrativeImportJson}
                  onChange={(e) => setNarrativeImportJson(e.target.value)}
                  placeholder='{"format":"armageddon-crusade-tracker-narrative-v1","entries":[...]}'
                  className="w-full p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-200"
                />
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleImportNarrativeJson}
                  className="px-3 py-2 rounded-lg bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-zinc-950 font-bold text-xs"
                >
                  {bulkBusy ? "Importing…" : "Import Narrative JSON"}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-zinc-500">
              Seeds: <code className="text-zinc-400">seed/agendas_armageddon_and_factions.json</code>,{" "}
              <code className="text-zinc-400">seed/missions_armageddon.json</code>,{" "}
              <code className="text-zinc-400">seed/narrative_endeavors_and_oathsworn.json</code>. Run{" "}
              <code className="text-zinc-400">schema_v2_2_force_narrative.sql</code> for force columns.
            </p>
          </div>
        )}
      </section>

      {/* ——— Entries ——— */}
      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-4 sm:p-5 space-y-4">
        <button
          type="button"
          onClick={() => toggleSection("entries")}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-zinc-100">
                Faction Rules, Agendas, Honours & Relics
              </h2>
              <p className="text-xs text-zinc-400">
                {entries.length} catalog entries · manual add / delete
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform ${openSections.entries ? "rotate-180" : ""}`}
          />
        </button>
        {openSections.entries && (
          <div className="space-y-4 border-t border-zinc-800 pt-4">
            <form
              onSubmit={handleAddEntry}
              className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 space-y-3"
            >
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
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Type</label>
                  <select
                    value={entryType}
                    onChange={(e) =>
                      setEntryType(e.target.value as FactionCrusadeEntry["entry_type"])
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  >
                    <option value="Agenda">Agenda</option>
                    <option value="Faction Rule">Faction Rule</option>
                    <option value="Battle Honour">Battle Honour</option>
                    <option value="Crusade Relic">Crusade Relic</option>
                    <option value="Oathsworn Campaign">Oathsworn Campaign</option>
                    <option value="Endeavour Imperative">Endeavour Imperative</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Title</label>
                  <input
                    value={entryTitle}
                    onChange={(e) => setEntryTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Unit Filter
                  </label>
                  <input
                    value={entryUnitFilter}
                    onChange={(e) => setEntryUnitFilter(e.target.value)}
                    placeholder="Any"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">CP Bonus</label>
                  <input
                    type="number"
                    value={entryCpBonus}
                    onChange={(e) => setEntryCpBonus(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Description
                  </label>
                  <textarea
                    value={entryDesc}
                    onChange={(e) => setEntryDesc(e.target.value)}
                    rows={2}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Entry
                  </button>
                </div>
              </div>
            </form>

            <div className="space-y-2 max-h-[28rem] overflow-y-auto pr-1">
              {entries.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 bg-zinc-900/80 border border-zinc-800 rounded-lg p-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-100">{item.title}</div>
                    <div className="text-[11px] text-zinc-500">
                      {item.faction} · {item.entry_type} · {item.unit_filter}
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{item.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(item.id)}
                    className="p-1 text-rose-400 hover:bg-rose-500/15 rounded shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {entries.length === 0 && (
                <p className="text-xs text-zinc-500">No catalog entries yet.</p>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
