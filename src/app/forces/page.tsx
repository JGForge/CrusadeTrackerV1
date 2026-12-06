"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, Shield, ChevronRight, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useViewMode } from "@/context/ViewModeContext";
import { Alliance, CrusadeForce, MatchRecord } from "@/types/crusade";
import { ALLIANCES } from "@/lib/crusadeRules";

export default function ForcesDirectoryPage() {
  const supabase = createClient();
  const { profile, effectiveAdmin } = useViewMode();
  const [forces, setForces] = useState<CrusadeForce[]>([]);
  const [linkedForceIds, setLinkedForceIds] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");
  const [faction, setFaction] = useState("Adeptus Custodes");
  const [alliance, setAlliance] = useState<Alliance>("Gatebreakers");
  const [creating, setCreating] = useState(false);

  const loadForces = useCallback(async () => {
    const [{ data: forceData }, { data: matchData }] = await Promise.all([
      supabase.from("crusade_forces").select("*").order("created_at", { ascending: true }),
      supabase.from("matches").select("attacker_force_id, defender_force_id"),
    ]);

    const allForces = (forceData || []) as CrusadeForce[];
    const myIds = new Set(
      allForces
        .filter((f) => profile && (f.user_id === profile.id || f.owner_id === profile.id))
        .map((f) => f.id)
    );

    const linked = new Set<string>(myIds);
    (matchData || []).forEach((m: Partial<MatchRecord>) => {
      if (m.attacker_force_id && m.defender_force_id) {
        if (myIds.has(m.attacker_force_id)) linked.add(m.defender_force_id);
        if (myIds.has(m.defender_force_id)) linked.add(m.attacker_force_id);
      }
    });
    setLinkedForceIds(linked);

    const visible = effectiveAdmin
      ? allForces
      : allForces.filter((f) => linked.has(f.id));

    setForces(visible);
  }, [supabase, profile, effectiveAdmin]);

  useEffect(() => {
    loadForces();
  }, [loadForces]);

  const handleCreateForce = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !name.trim()) return;
    setCreating(true);
    await supabase.from("crusade_forces").insert({
      user_id: profile.id,
      owner_id: profile.id,
      name: name.trim(),
      faction: faction.trim(),
      alliance,
    });
    setName("");
    setCreating(false);
    loadForces();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#14171f] border border-zinc-800 rounded-xl p-5">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Crusade Forces</h1>
          <p className="text-xs text-zinc-400">
            Your rosters and opponent forces linked via an active or completed match.
          </p>
        </div>

        {profile && (
          <form onSubmit={handleCreateForce} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="New Crusade Force name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-zinc-100"
              required
            />
            <input
              type="text"
              placeholder="Faction (e.g. Space Wolves)"
              value={faction}
              onChange={(e) => setFaction(e.target.value)}
              className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-zinc-100"
              required
            />
            <select
              value={alliance}
              onChange={(e) => setAlliance(e.target.value as Alliance)}
              className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-zinc-100"
            >
              {ALLIANCES.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name} — {a.subtitle}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={creating}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Create Force</span>
            </button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {forces.map((f) => {
          const isMine = profile && (f.user_id === profile.id || f.owner_id === profile.id);
          return (
            <Link
              key={f.id}
              href={`/forces/${f.id}`}
              className="group bg-[#14171f] hover:bg-[#191d27] border border-zinc-800 hover:border-amber-500/40 rounded-xl p-5 flex items-center justify-between transition"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400" />
                  <h2 className="text-lg font-bold text-zinc-100 group-hover:text-amber-300">
                    {f.name}
                  </h2>
                  {!isMine && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {linkedForceIds.has(f.id) ? "Match Opponent" : "Admin Inspection"}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400">
                  {f.faction} • <span className="text-amber-300 font-semibold">{f.alliance}</span>
                </p>
                <p className="text-xs text-zinc-400">
                  RP Bank: <span className="text-zinc-100 font-semibold">{f.rp_bank} RP</span> •
                  Record: {f.wins}W / {f.losses}L ({f.battles_played} battles)
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-amber-400" />
            </Link>
          );
        })}

        {forces.length === 0 && (
          <div className="col-span-full bg-[#14171f] border border-zinc-800 rounded-xl p-8 text-center space-y-2">
            <Lock className="w-6 h-6 text-zinc-500 mx-auto" />
            <p className="text-sm text-zinc-300 font-semibold">No visible Crusade Forces yet.</p>
            <p className="text-xs text-zinc-400">
              Create your own force above, or link into a match with another player to inspect their roster.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
