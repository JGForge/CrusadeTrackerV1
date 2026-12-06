"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BookOpen, Upload, Shield, Sparkles, FileJson } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CrusadeForce, CrusadeUnit, FactionCrusadeEntry, HonourOrRelic, ForceEndeavor, ForceOathswornCampaign } from "@/types/crusade";
import { parseNewRecruitJson } from "@/lib/newRecruitParser";
import { getRankForXp } from "@/lib/crusadeRules";

function toHonours(titles: string[]): HonourOrRelic[] {
  return (titles || []).filter(Boolean).map((title) => ({
    title,
    description: "",
    cp_value: 1,
  }));
}

export default function ForceDetailPage() {
  const params = useParams<{ forceId: string }>();
  const forceId = params.forceId;
  const supabase = createClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [force, setForce] = useState<CrusadeForce | null>(null);
  const [units, setUnits] = useState<CrusadeUnit[]>([]);
  const [factionRules, setFactionRules] = useState<FactionCrusadeEntry[]>([]);
  const [rawJson, setRawJson] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [importing, setImporting] = useState(false);
  const [narrativeCatalog, setNarrativeCatalog] = useState<FactionCrusadeEntry[]>([]);
  const [narrativeMsg, setNarrativeMsg] = useState("");
  const [includeUnbound, setIncludeUnbound] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);

  const loadData = useCallback(async () => {
    const { data: fData, error: fErr } = await supabase
      .from("crusade_forces")
      .select("*")
      .eq("id", forceId)
      .single();

    if (fErr || !fData) {
      setForce(null);
      setStatusMsg(fErr?.message || "Force not found (check you are signed in).");
      return;
    }
    setForce(fData as CrusadeForce);

    const [{ data: uData }, { data: rData }, { data: nData }] = await Promise.all([
      supabase.from("crusade_units").select("*").eq("force_id", forceId).order("created_at"),
      supabase
        .from("faction_crusade_entries")
        .select("*")
        .ilike("faction", `%${fData.faction}%`),
      supabase
        .from("faction_crusade_entries")
        .select("*")
        .in("entry_type", ["Endeavour Imperative", "Oathsworn Campaign"]),
    ]);

    if (uData) setUnits(uData as CrusadeUnit[]);
    if (rData) setFactionRules((rData as FactionCrusadeEntry[]).filter((e) => e.entry_type === "Agenda" || e.entry_type === "Faction Rule" || e.entry_type === "Battle Honour" || e.entry_type === "Crusade Relic"));
    if (nData) setNarrativeCatalog(nData as FactionCrusadeEntry[]);
  }, [forceId, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawJson(text);
    setStatusMsg(`Loaded file: ${file.name} (${Math.round(text.length / 1024)} KB)`);
  };


  const saveEndeavors = async (next: ForceEndeavor[]) => {
    if (!force) return;
    const { error } = await supabase.from("crusade_forces").update({ endeavors: next }).eq("id", force.id);
    if (error) {
      setNarrativeMsg(error.message);
      return;
    }
    setForce({ ...force, endeavors: next });
    setNarrativeMsg("Endeavors updated.");
  };

  const addEndeavorFromCatalog = async (entry: FactionCrusadeEntry) => {
    const current = force?.endeavors || [];
    if (current.some((e) => e.title === entry.title)) {
      setNarrativeMsg("Already tracking that endeavor.");
      return;
    }
    const next: ForceEndeavor[] = [
      ...current,
      {
        title: entry.title,
        status: "active",
        description: entry.description,
        imperative: entry.title,
      },
    ];
    await saveEndeavors(next);
  };

  const setEndeavorStatus = async (title: string, status: ForceEndeavor["status"]) => {
    const next = (force?.endeavors || []).map((e) => (e.title === title ? { ...e, status } : e));
    await saveEndeavors(next);
  };

  const activateOathsworn = async (entry: FactionCrusadeEntry) => {
    if (!force) return;
    const campaign: ForceOathswornCampaign = {
      name: entry.title,
      faction: entry.faction,
      status: "active",
      battles_required: 4,
      battles_completed: 0,
      description: entry.description,
      bonus_agendas: [],
    };
    const { error } = await supabase
      .from("crusade_forces")
      .update({ oathsworn_campaign: campaign })
      .eq("id", force.id);
    if (error) {
      setNarrativeMsg(error.message + " — run schema_v2_2_force_narrative.sql if columns are missing.");
      return;
    }
    setForce({ ...force, oathsworn_campaign: campaign });
    setNarrativeMsg(`Activated Oathsworn: ${entry.title}`);
  };

  const clearOathsworn = async () => {
    if (!force) return;
    await supabase.from("crusade_forces").update({ oathsworn_campaign: null }).eq("id", force.id);
    setForce({ ...force, oathsworn_campaign: null });
    setNarrativeMsg("Oathsworn campaign cleared.");
  };

  const bumpOathswornBattle = async () => {
    if (!force?.oathsworn_campaign) return;
    const c = force.oathsworn_campaign;
    const battles_completed = Math.min(c.battles_required, (c.battles_completed || 0) + 1);
    const status = battles_completed >= c.battles_required ? "completed" : c.status;
    const next = { ...c, battles_completed, status: status as ForceOathswornCampaign["status"] };
    await supabase.from("crusade_forces").update({ oathsworn_campaign: next }).eq("id", force.id);
    setForce({ ...force, oathsworn_campaign: next });
  };

  const handleImportNewRecruit = async () => {
    if (!force || !rawJson.trim()) {
      setStatusMsg("Paste or upload a New Recruit JSON first.");
      return;
    }
    setImporting(true);
    setStatusMsg("Parsing…");
    try {
      const roster = parseNewRecruitJson(rawJson);
      const armyUnits = roster.units;
      const unbound = roster.unboundAdversaries;
      const toImport = includeUnbound ? [...armyUnits, ...unbound] : armyUnits;

      if (toImport.length === 0) {
        setStatusMsg(
          `No roster units found. Parser saw ${unbound.length} Unbound Adversary entries ` +
            `(enable "Also import Unbound Adversaries" if you want those).`
        );
        setImporting(false);
        return;
      }

      if (replaceExisting && units.length > 0) {
        await supabase.from("crusade_units").delete().eq("force_id", force.id);
      }

      const rows = toImport.map((u) => {
        const displayName = u.customName || u.name;
        const rank =
          u.rank && u.rank !== "Battle-ready"
            ? u.rank
            : getRankForXp(u.xp || 0);
        return {
          force_id: force.id,
          name: displayName,
          unit_type:
            u.keywords.find((k) =>
              /infantry|character|vehicle|monster|mounted|beast|swarms?/i.test(k)
            ) ||
            u.keywords[0] ||
            "Infantry",
          faction_keywords: u.keywords,
          points: Math.round(u.totalPts || u.basePts || 0),
          xp: u.xp || 0,
          rank,
          crusade_points: u.crusadePoints || 0,
          kills: u.kills || 0,
          battles_survived: u.battlesSurvived || 0,
          is_warlord: u.enhancements.some((e) => e.toLowerCase() === "warlord"),
          is_epic_hero: u.keywords.some((k) => k.toLowerCase().includes("epic hero")),
          is_titanic: u.keywords.some((k) => k.toLowerCase().includes("titanic")),
          is_unbound_adversary: u.isUnboundAdversary,
          battle_honours: toHonours(u.battleHonours),
          battle_scars: toHonours(u.battleScars),
          relics: toHonours(u.relics),
          equipment_notes: [
            u.wargear.length ? `Wargear: ${u.wargear.join(", ")}` : "",
            u.enhancements.length ? `Enhancements: ${u.enhancements.join(", ")}` : "",
            u.name !== displayName ? `Datasheet: ${u.name}` : "",
          ]
            .filter(Boolean)
            .join(" | ") || null,
        };
      });

      const { error: insertErr } = await supabase.from("crusade_units").insert(rows);
      if (insertErr) {
        setStatusMsg(`Import failed: ${insertErr.message}`);
        setImporting(false);
        return;
      }

      // Sync Order of Battle meta onto the force when present
      const oob = roster.orderOfBattle;
      const forcePatch: Record<string, number | string | string[] | null> = {};
      if (oob.supplyLimit != null) forcePatch.supply_limit = oob.supplyLimit;
      if (oob.requisitionPoints != null) forcePatch.rp_bank = oob.requisitionPoints;
      if (oob.battleTally != null) forcePatch.battles_played = oob.battleTally;
      if (oob.victories != null) forcePatch.wins = oob.victories;
      if (roster.detachments.length > 0) {
        forcePatch.detachments = roster.detachments.map((d) => d.name);
        forcePatch.detachment_points = roster.totalDetachmentPoints;
      }
      if (roster.faction && (!force.faction || force.faction === "Unaligned")) {
        forcePatch.faction = roster.faction.replace(/^Imperium - /i, "").replace(/^Chaos - /i, "");
      }
      if (Object.keys(forcePatch).length > 0) {
        await supabase.from("crusade_forces").update(forcePatch).eq("id", force.id);
      }

      const skipped = includeUnbound ? 0 : unbound.length;
      setStatusMsg(
        `Imported ${rows.length} unit(s) from "${roster.rosterName}"` +
          (skipped ? ` · skipped ${skipped} Unbound Adversary reference(s)` : "") +
          (oob.supplyLimit != null ? ` · Supply Limit ${oob.supplyLimit}` : "") +
          (oob.requisitionPoints != null ? ` · RP ${oob.requisitionPoints}` : "") +
          "."
      );
      setRawJson("");
      await loadData();
    } catch (err: unknown) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Invalid JSON. Paste a New Recruit 11th Edition roster export."
      );
    } finally {
      setImporting(false);
    }
  };

  if (!force) {
    return (
      <div className="space-y-4">
        <Link href="/forces" className="inline-flex items-center gap-1.5 text-sm text-amber-400">
          <ArrowLeft className="w-4 h-4" /> Back to Forces
        </Link>
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-6 text-sm text-zinc-400">
          {statusMsg || "Loading force…"}
        </div>
      </div>
    );
  }

  const totalPts = units.reduce((s, u) => s + (u.points || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/forces" className="inline-flex items-center gap-1.5 text-xs text-amber-400 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Forces
          </Link>
          <h1 className="text-2xl font-bold text-zinc-100">{force.name}</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Faction: <span className="font-semibold text-zinc-200">{force.faction}</span> • Alliance:{" "}
            <span className="font-semibold text-amber-300">{force.alliance}</span>
          </p>
          <p className="text-xs text-zinc-500 mt-1 font-mono">/forces/{force.id}</p>
        </div>
        <div className="text-right text-xs text-zinc-400 space-y-1">
          <div>
            OoB: <span className="text-zinc-100 font-bold">{totalPts}</span> /{" "}
            <span className="text-zinc-300">{force.supply_limit}</span> pts
          </div>
          <div>
            RP Bank: <span className="text-zinc-100 font-semibold">{force.rp_bank}</span> • Record:{" "}
            {force.wins}W / {force.losses}L ({force.battles_played} battles)
          </div>
        </div>
      </div>

      {factionRules.length > 0 && (
        <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-zinc-100">Faction Crusade Entries</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {factionRules.slice(0, 8).map((rule) => (
              <div key={rule.id} className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">{rule.title}</span>
                  <span className="text-[10px] text-zinc-500 uppercase">{rule.entry_type}</span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{rule.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-zinc-100">
              Order of Battle ({units.length} units · {totalPts} pts)
            </h2>
          </div>
        </div>
        {units.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No units yet. Paste a New Recruit JSON below to populate this force.
          </p>
        ) : (
          <div className="space-y-2">
            {units.map((u) => (
              <div
                key={u.id}
                className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm text-zinc-100">
                    {u.name}
                    {u.is_warlord && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        WARLORD
                      </span>
                    )}
                    {u.is_unbound_adversary && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        UNBOUND
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-amber-300 font-bold">{u.points} pts</div>
                </div>
                <div className="text-[11px] text-zinc-400">
                  {u.unit_type} • Rank:{" "}
                  <span className="text-zinc-200 font-semibold">{u.rank}</span> ({u.xp} XP) •{" "}
                  <span className="text-amber-300">{u.crusade_points} CP</span> • Kills: {u.kills}
                </div>
                {(u.battle_honours?.length > 0 ||
                  u.relics?.length > 0 ||
                  u.battle_scars?.length > 0) && (
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {u.battle_honours?.map((h, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      >
                        <Sparkles className="w-3 h-3 inline mr-1" />
                        {h.title} (+{h.cp_value} CP)
                      </span>
                    ))}
                    {u.relics?.map((r, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      >
                        Relic: {r.title} (+{r.cp_value} CP)
                      </span>
                    ))}
                    {u.battle_scars?.map((s, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30"
                      >
                        Scar: {s.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>


      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-violet-400" />
          <h2 className="text-base font-bold text-zinc-100">Narrative Track — Endeavors & Oathsworn</h2>
        </div>
        {narrativeMsg && <p className="text-xs text-amber-300">{narrativeMsg}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-violet-300">Active Endeavors (Custodes)</h3>
            {(force.endeavors || []).length === 0 ? (
              <p className="text-[11px] text-zinc-500">None active. Add from catalog below.</p>
            ) : (
              (force.endeavors || []).map((e) => (
                <div key={e.title} className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3 space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-sm font-semibold text-zinc-100">{e.title}</span>
                    <span className="text-[10px] uppercase text-violet-300">{e.status}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 line-clamp-2">{e.description}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(["active", "completed", "failed", "locked"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setEndeavorStatus(e.title, s)}
                        className="text-[10px] px-2 py-0.5 rounded border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
            <div className="space-y-1 pt-1">
              {narrativeCatalog
                .filter((e) => e.entry_type === "Endeavour Imperative")
                .map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => addEndeavorFromCatalog(e)}
                    className="w-full text-left text-[11px] px-2 py-1.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-violet-500/40"
                  >
                    + {e.title}
                  </button>
                ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">Oathsworn Campaign (SM / SW)</h3>
            {force.oathsworn_campaign ? (
              <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3 space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-100">{force.oathsworn_campaign.name}</span>
                  <span className="text-[10px] uppercase text-sky-300">{force.oathsworn_campaign.status}</span>
                </div>
                <p className="text-[11px] text-zinc-400">{force.oathsworn_campaign.description}</p>
                <p className="text-xs text-zinc-300">
                  Battles: {force.oathsworn_campaign.battles_completed} / {force.oathsworn_campaign.battles_required}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={bumpOathswornBattle}
                    className="text-[11px] px-2 py-1 rounded bg-sky-600/80 text-white font-semibold"
                  >
                    +1 battle
                  </button>
                  <button
                    type="button"
                    onClick={clearOathsworn}
                    className="text-[11px] px-2 py-1 rounded border border-zinc-700 text-zinc-300"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500">No active Oathsworn campaign.</p>
            )}
            <div className="space-y-1 pt-1">
              {narrativeCatalog
                .filter((e) => e.entry_type === "Oathsworn Campaign")
                .map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => activateOathsworn(e)}
                    className="w-full text-left text-[11px] px-2 py-1.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-sky-500/40"
                  >
                    Activate: {e.title}{" "}
                    <span className="text-zinc-500">({e.faction})</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Upload className="w-4 h-4 text-amber-400" />
          <h2 className="text-base font-bold text-zinc-100">
            New Recruit 11e JSON Import
          </h2>
        </div>
        <p className="text-xs text-zinc-400">
          Export from New Recruit as JSON. Your Custodes (or other) army lives under the nested{" "}
          <span className="text-zinc-300">Crusade Army</span> force; Unbound Adversaries on the
          root force are skipped by default.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFile}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-100"
          >
            <FileJson className="w-3.5 h-3.5" />
            Choose .json file
          </button>
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 px-2">
            <input
              type="checkbox"
              checked={includeUnbound}
              onChange={(e) => setIncludeUnbound(e.target.checked)}
              className="rounded border-zinc-600"
            />
            Also import Unbound Adversaries
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 px-2">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="rounded border-zinc-600"
            />
            Replace existing units
          </label>
        </div>
        <textarea
          rows={6}
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder="Or paste New Recruit 11th Edition JSON here…"
          className="w-full p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-amber-300 max-w-xl">{statusMsg}</span>
          <button
            type="button"
            disabled={importing}
            onClick={handleImportNewRecruit}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold text-xs"
          >
            {importing ? "Importing…" : "Add to Order of Battle"}
          </button>
        </div>
      </section>
    </div>
  );
}
