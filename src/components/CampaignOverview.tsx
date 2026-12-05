"use client";

import React from "react";
import { Radio, Rocket, Flame, Factory, Swords, ShieldAlert } from "lucide-react";
import { Alliance, CampaignState, CrusadeForce, MatchRecord } from "@/types/crusade";
import { ALLIANCES, getActivePointsLimit } from "@/lib/crusadeRules";

interface CampaignOverviewProps {
  campaignState: CampaignState;
  forces: CrusadeForce[];
  matches: MatchRecord[];
  onOpenMatch: (matchId: string) => void;
  onGoToSetup: () => void;
}

function ownerBadge(owner: Alliance | null) {
  if (!owner) {
    return (
      <span className="text-xs px-2 py-0.5 rounded bg-ash-700 text-gray-300">
        Unclaimed
      </span>
    );
  }
  const found = ALLIANCES.find((a) => a.name === owner);
  return (
    <span className={`text-xs px-2 py-0.5 rounded border font-semibold ${found?.badgeClass ?? ""}`}>
      {owner}
    </span>
  );
}

export default function CampaignOverview({
  campaignState,
  forces,
  matches,
  onOpenMatch,
  onGoToSetup,
}: CampaignOverviewProps) {
  const cap = getActivePointsLimit(
    campaignState.current_phase,
    campaignState.final_conflict_active
  );

  const tiles = [
    {
      key: "munitorium",
      title: "Munitorium",
      owner: campaignState.munitorium_owner,
      icon: <Factory className="w-5 h-5 text-amber-400" />,
      effect: "Controlling Alliance uses Rearm and Resupply for 0 RP.",
    },
    {
      key: "comms_center",
      title: "Comms Center",
      owner: campaignState.comms_center_owner,
      icon: <Radio className="w-5 h-5 text-sky-400" />,
      effect: "Controlling Alliance gains +1 extra RP every 2 battles.",
    },
    {
      key: "launch_tower",
      title: "Launch Tower",
      owner: campaignState.launch_tower_owner,
      icon: <Rocket className="w-5 h-5 text-purple-400" />,
      effect:
        "Challenge non-Hive/non-Named tiles without adjacency. Loss auto-fails destroyed Attacker Out of Action tests & forces surviving Attacker units to test.",
    },
    {
      key: "crash_landing",
      title: "Crash Landing",
      owner: campaignState.crash_landing_owner,
      icon: <Flame className="w-5 h-5 text-orange-400" />,
      effect:
        "Controlling Alliance unit ranking up in a Crash Landing battle also gains a Relic (Phase 2 max 2/player, Phase 3 max 1/player).",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ALLIANCES.map((a) => {
          const allianceForces = forces.filter((f) => f.alliance === a.name);
          const totalBattles = allianceForces.reduce((acc, f) => acc + f.battles_played, 0);
          const totalVictories = allianceForces.reduce((acc, f) => acc + f.victories, 0);
          return (
            <div
              key={a.name}
              className="rounded-xl bg-ash-900 border border-ash-700 p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs px-2.5 py-0.5 rounded border font-semibold ${a.badgeClass}`}>
                    {a.subtitle}
                  </span>
                  <span className="text-xs text-gray-400">
                    {allianceForces.length} {allianceForces.length === 1 ? "Force" : "Forces"}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white mt-2">{a.name}</h3>
              </div>
              <div className="mt-4 pt-3 border-t border-ash-800 flex items-center justify-between text-xs text-gray-300">
                <span>Victories: <strong className="text-white">{totalVictories}</strong></span>
                <span>Battles Logged: <strong className="text-white">{totalBattles}</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-bold text-white">Strategic Hex Tiles</h2>
            <p className="text-xs text-gray-400">
              Active Cap: {cap} pts • Territory Control is the primary campaign victory decider.
            </p>
          </div>
          <button
            onClick={onGoToSetup}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs sm:text-sm"
          >
            <Swords className="w-4 h-4" />
            New Match Setup
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tiles.map((tile) => (
            <div
              key={tile.key}
              className="rounded-xl bg-ash-900 border border-ash-700 p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {tile.icon}
                    <h3 className="font-bold text-white text-sm">{tile.title}</h3>
                  </div>
                  {ownerBadge(tile.owner)}
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">{tile.effect}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <h3 className="font-bold text-white text-base">Armageddon Hellscape Rules</h3>
          </div>
          <div className="space-y-2.5">
            {(campaignState.hellscape_rules ?? []).map((rule) => (
              <div
                key={rule.id}
                className="p-3 rounded-lg bg-ash-800/80 border border-ash-700/80"
              >
                <div className="font-semibold text-sm text-amber-300">{rule.title}</div>
                <p className="text-xs text-gray-300 mt-1">{rule.effect}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-ash-900 border border-ash-700 p-5">
          <h3 className="font-bold text-white text-base mb-3">Recent & Active Engagements</h3>
          {matches.length === 0 ? (
            <p className="text-xs text-gray-400">
              No matches recorded yet. Launch the Pre-Game Match Setup Wizard to start a battle.
            </p>
          ) : (
            <div className="space-y-2.5">
              {matches.slice(0, 6).map((m) => (
                <div
                  key={m.id}
                  onClick={() => onOpenMatch(m.id)}
                  className="p-3 rounded-lg bg-ash-800/80 hover:bg-ash-800 border border-ash-700 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {m.attacker_name} ({m.attacker_alliance}) vs. {m.defender_name} ({m.defender_alliance})
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      {m.mission_name} • Phase {m.phase} • {m.scoring_mode}
                    </div>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded bg-ash-700 text-amber-300 font-medium capitalize">
                    {m.status.replace("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
