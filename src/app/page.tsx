"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Swords, ShieldAlert, Radio, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useViewMode } from "@/context/ViewModeContext";
import { Alliance, CrusadeForce, MatchRecord } from "@/types/crusade";
import { ALLIANCES } from "@/lib/crusadeRules";

interface CampaignTileRow {
  id: string;
  name: string;
  controlling_alliance: string | null;
  effect_text: string;
}

interface HellscapeRow {
  id: string;
  title: string;
  description: string;
}

export default function CampaignOverviewPage() {
  const supabase = createClient();
  const { profile, effectiveAdmin } = useViewMode();
  const [tiles, setTiles] = useState<CampaignTileRow[]>([]);
  const [hellscape, setHellscape] = useState<HellscapeRow[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [forcesMap, setForcesMap] = useState<Record<string, string>>({});
  const [forces, setForces] = useState<CrusadeForce[]>([]);

  useEffect(() => {
    async function load() {
      const [{ data: tileData }, { data: hellData }, { data: forceData }, { data: matchData }] =
        await Promise.all([
          supabase.from("campaign_tiles").select("*"),
          supabase.from("hellscape_rules").select("*"),
          supabase.from("crusade_forces").select("id, name, user_id, owner_id, alliance, wins, losses, battles_played"),
          supabase.from("matches").select("*").order("created_at", { ascending: false }).limit(15),
        ]);

      if (tileData) setTiles(tileData as CampaignTileRow[]);
      if (hellData) setHellscape(hellData as HellscapeRow[]);

      const fMap: Record<string, string> = {};
      const myForceIds = new Set<string>();
      const forceList = (forceData || []) as CrusadeForce[];
      forceList.forEach((f) => {
        fMap[f.id] = f.name;
        if (profile && (f.user_id === profile.id || f.owner_id === profile.id)) {
          myForceIds.add(f.id);
        }
      });
      setForcesMap(fMap);
      setForces(forceList);

      const filteredMatches = ((matchData || []) as MatchRecord[]).filter((m) => {
        if (effectiveAdmin) return true;
        return myForceIds.has(m.attacker_force_id) || myForceIds.has(m.defender_force_id);
      });
      setMatches(filteredMatches);
    }
    load();
  }, [supabase, profile, effectiveAdmin]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ALLIANCES.map((a) => {
          const allianceForces = forces.filter((f) => f.alliance === a.name);
          const victories = allianceForces.reduce((sum, f) => sum + (f.wins || 0), 0);
          const battles = allianceForces.reduce((sum, f) => sum + (f.battles_played || 0), 0);
          const tilesHeld = tiles.filter(
            (t) => t.controlling_alliance === a.name
          ).length;
          return (
            <div
              key={a.name}
              className={`bg-[#14171f] border ${a.borderClass} rounded-xl p-4 flex flex-col justify-between`}
            >
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                  {a.subtitle}
                </span>
                <h2 className="text-xl font-bold text-zinc-100 mt-1">{a.name}</h2>
              </div>
              <div className="mt-3 pt-3 border-t border-zinc-800 grid grid-cols-3 gap-2 text-xs text-zinc-400">
                <div>
                  <div className="text-zinc-100 font-bold text-sm">{allianceForces.length}</div>
                  Forces
                </div>
                <div>
                  <div className="text-zinc-100 font-bold text-sm">{victories}W</div>
                  Wins
                </div>
                <div>
                  <div className="text-zinc-100 font-bold text-sm">{tilesHeld}</div>
                  Tiles
                </div>
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">{battles} battles logged</div>
            </div>
          );
        })}
      </div>

      <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-zinc-100">Strategic Hex Tiles</h2>
            <p className="text-xs text-zinc-400">Territory Control is the primary campaign victory decider.</p>
          </div>
          <Link
            href="/matches/setup"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm"
          >
            <Swords className="w-4 h-4" />
            <span>New Match Setup</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {tiles.map((t) => (
            <div key={t.id} className="bg-zinc-900/90 border border-zinc-800 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-zinc-100">{t.name}</span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-amber-300 font-semibold">
                  {t.controlling_alliance || "Contested"}
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">{t.effect_text}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-400">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="text-base font-bold text-zinc-100">Armageddon Hellscape Rules</h2>
          </div>
          <div className="space-y-2.5">
            {hellscape.map((h) => (
              <div key={h.id} className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-3">
                <div className="font-semibold text-sm text-amber-300">{h.title}</div>
                <p className="text-xs text-zinc-400 mt-1">{h.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[#14171f] border border-zinc-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-400">
            <Radio className="w-5 h-5" />
            <h2 className="text-base font-bold text-zinc-100">Recent & Active Engagements</h2>
          </div>
          {matches.length === 0 ? (
            <p className="text-xs text-zinc-400">No linked engagements yet. Start one via Match Setup.</p>
          ) : (
            <div className="space-y-2.5">
              {matches.map((m) => {
                const href =
                  m.status === "completed"
                    ? `/matches/${m.match_code}/post-battle`
                    : `/matches/${m.match_code}`;
                return (
                  <Link
                    key={m.id}
                    href={href}
                    className="flex items-center justify-between bg-zinc-900/90 hover:bg-zinc-800/90 border border-zinc-800 rounded-lg p-3 transition"
                  >
                    <div>
                      <div className="text-sm font-bold text-zinc-100">
                        {forcesMap[m.attacker_force_id] || "Attacker"} vs.{" "}
                        {forcesMap[m.defender_force_id] || "Defender"}
                      </div>
                      <div className="text-xs text-zinc-400">
                        Code: <span className="font-mono text-amber-300">{m.match_code}</span> •{" "}
                        {m.mission_snapshot?.title || "Custom Mission"} •{" "}
                        <span className="uppercase font-semibold">{m.status}</span>
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-zinc-400" />
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
