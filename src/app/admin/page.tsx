"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Map, BookOpen, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useViewMode } from "@/context/ViewModeContext";
import { FactionCrusadeEntry, MissionRecord } from "@/types/crusade";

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

  // Faction Crusade Rules / Agendas / Honours / Relics
  const [entries, setEntries] = useState<FactionCrusadeEntry[]>([]);
  const [entryFaction, setEntryFaction] = useState("Core Armageddon");
  const [entryType, setEntryType] = useState<FactionCrusadeEntry["entry_type"]>("Agenda");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryUnitFilter, setEntryUnitFilter] = useState("Any");
  const [entryCpBonus, setEntryCpBonus] = useState(1);
  const [entryDesc, setEntryDesc] = useState("");

  const loadAll = async () => {
    const [{ data: mData }, { data: eData }] = await Promise.all([
      supabase.from("missions").select("*").order("table_name").order("mission_number"),
      supabase.from("faction_crusade_entries").select("*").order("faction").order("entry_type"),
    ]);
    if (mData) setMissions(mData as MissionRecord[]);
    if (eData) setEntries(eData as FactionCrusadeEntry[]);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // Group missions by table_name
  const groupedMissions = missions.reduce<Record<string, MissionRecord[]>>((acc, m) => {
    const key = m.table_name || "Table A";
    acc[key] = acc[key] || [];
    acc[key].push(m);
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      {/* Reworked Mission Tables Editor */}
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

        {/* Add Mission Form */}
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

        {/* Grouped Mission Tables */}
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

      {/* Faction-Specific Crusade Rules, Agendas, Battle Honours & Relics */}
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
