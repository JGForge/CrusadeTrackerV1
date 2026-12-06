"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BookOpen, Upload, Shield, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CrusadeForce, CrusadeUnit, FactionCrusadeEntry } from "@/types/crusade";

interface RawSelection {
  type?: string;
  name?: string;
  customName?: string;
  costs?: { name?: string; value?: number }[];
  categories?: { name?: string }[];
  selections?: RawSelection[];
}

export default function ForceDetailPage() {
  const params = useParams<{ forceId: string }>();
  const forceId = params.forceId;
  const supabase = createClient();

  const [force, setForce] = useState<CrusadeForce | null>(null);
  const [units, setUnits] = useState<CrusadeUnit[]>([]);
  const [factionRules, setFactionRules] = useState<FactionCrusadeEntry[]>([]);
  const [rawJson, setRawJson] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const loadData = useCallback(async () => {
    const { data: fData } = await supabase
      .from("crusade_forces")
      .select("*")
      .eq("id", forceId)
      .single();

    if (!fData) return;
    setForce(fData as CrusadeForce);

    const [{ data: uData }, { data: rData }] = await Promise.all([
      supabase.from("crusade_units").select("*").eq("force_id", forceId).order("created_at"),
      supabase
        .from("faction_crusade_entries")
        .select("*")
        .ilike("faction", `%${fData.faction}%`),
    ]);

    if (uData) setUnits(uData as CrusadeUnit[]);
    if (rData) setFactionRules(rData as FactionCrusadeEntry[]);
  }, [forceId, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleImportNewRecruit = async () => {
    if (!force || !rawJson.trim()) return;
    try {
      const parsed = JSON.parse(rawJson);
      const selections: RawSelection[] =
        parsed?.roster?.forces?.[0]?.selections || parsed?.forces?.[0]?.selections || [];

      const importedUnits = selections
        .filter((s) => s.type === "unit" || s.type === "model")
        .map((s) => {
          const ptsCost = (s.costs || []).find((c) => c.name === "pts")?.value || 0;
          const categories = (s.categories || [])
            .map((c) => c.name || "")
            .filter(Boolean);
          const isWarlord = (s.selections || []).some((sub) =>
            String(sub.name || "").toLowerCase().includes("warlord")
          );
          return {
            force_id: force.id,
            name: s.customName || s.name || "Unnamed Unit",
            unit_type: categories[0] || "Infantry",
            faction_keywords: categories,
            points: Number(ptsCost) || 0,
            is_warlord: isWarlord,
            is_epic_hero: categories.some((c) => c.toLowerCase().includes("epic hero")),
            is_titanic: categories.some((c) => c.toLowerCase().includes("titanic")),
          };
        });

      if (importedUnits.length === 0) {
        setStatusMsg("No unit entries detected in JSON.");
        return;
      }

      await supabase.from("crusade_units").insert(importedUnits);
      setRawJson("");
      setStatusMsg(`Imported ${importedUnits.length} units into ${force.name}.`);
      loadData();
    } catch {
      setStatusMsg("Invalid JSON format. Paste a valid New Recruit 11e .json export.");
    }
  };

  if (!force) {
    return (
      <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-6 space-y-3">
        <p className="text-sm text-zinc-300">
          Force not found or hidden (opponent forces only appear once linked via a match).
        </p>
        <Link href="/forces" className="inline-flex items-center gap-1.5 text-xs text-amber-400">
          <ArrowLeft className="w-4 h-4" /> Back to Crusade Forces
        </Link>
      </div>
    );
  }

  const totalSupplyUsed = units.reduce((acc, u) => acc + (u.points || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/forces" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-amber-400">
          <ArrowLeft className="w-4 h-4" /> All Crusade Forces
        </Link>
        <span className="text-xs font-mono text-zinc-500">/forces/{force.id}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-2">
          <span className="text-xs uppercase font-bold tracking-wider text-zinc-400">
            Order of Battle Summary
          </span>
          <h1 className="text-2xl font-bold text-zinc-100">{force.name}</h1>
          <p className="text-xs text-zinc-300">
            Faction: <span className="font-semibold">{force.faction}</span> • Alliance:{" "}
            <span className="text-amber-400 font-semibold">{force.alliance}</span>
          </p>
          <p className="text-xs text-zinc-300">
            Supply Used:{" "}
            <span className="font-bold text-zinc-100">
              {totalSupplyUsed} / {force.supply_limit} pts
            </span>{" "}
            • RP Bank: <span className="text-amber-400 font-bold">{force.rp_bank} RP</span>
          </p>
          <p className="text-xs text-zinc-400">
            Record: {force.wins}W / {force.losses}L ({force.battles_played} battles)
          </p>
        </div>

        <div className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-zinc-100">
              Faction-Specific Crusade Rules & Agendas ({force.faction})
            </h2>
          </div>
          {factionRules.length === 0 ? (
            <p className="text-xs text-zinc-400">
              No faction-specific rules seeded for {force.faction} yet. Add them in Admin DB under{" "}
              <span className="text-amber-300">Faction Crusade Rules & Agendas</span>.
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {factionRules.map((rule) => (
                <div key={rule.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300">{rule.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {rule.entry_type}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">{rule.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-400" />
          <h2 className="text-base font-bold text-zinc-100">Order of Battle Units ({units.length})</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {units.map((u) => (
            <div key={u.id} className="bg-zinc-900/90 border border-zinc-800 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-zinc-100">{u.name}</span>
                <span className="text-xs font-semibold text-amber-400">{u.points} pts</span>
              </div>
              <div className="text-xs text-zinc-400">
                {u.unit_type} • Rank: <span className="text-zinc-200 font-semibold">{u.rank}</span> ({u.xp} XP) •{" "}
                <span className="text-amber-300">{u.crusade_points} CP</span> • Kills: {u.kills}
              </div>
              {(u.battle_honours?.length > 0 || u.relics?.length > 0 || u.battle_scars?.length > 0) && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {u.battle_honours?.map((h, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      <Sparkles className="w-3 h-3 inline mr-1" />
                      {h.title} (+{h.cp_value} CP)
                    </span>
                  ))}
                  {u.relics?.map((r, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Relic: {r.title} (+{r.cp_value} CP)
                    </span>
                  ))}
                  {u.battle_scars?.map((s, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                      Scar: {s.title}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Upload className="w-4 h-4 text-amber-400" />
          <h2 className="text-base font-bold text-zinc-100">11th Edition New Recruit (.json) Roster Parser</h2>
        </div>
        <textarea
          rows={4}
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder="Paste New Recruit 11th Edition JSON here..."
          className="w-full p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-amber-300">{statusMsg}</span>
          <button
            type="button"
            onClick={handleImportNewRecruit}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs"
          >
            Add to Order of Battle
          </button>
        </div>
      </section>
    </div>
  );
}
