"use client";

import React from "react";
import { Shield, Swords, Users, Flame, LogOut, LogIn, Trophy } from "lucide-react";
import { CampaignState, Profile } from "@/types/crusade";
import { getActivePointsLimit } from "@/lib/crusadeRules";

export type ActiveTab = "overview" | "forces" | "setup" | "live" | "postbattle" | "admin";

interface NavbarProps {
  userEmail: string | null;
  profile: Profile | null;
  campaignState: CampaignState;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onDiscordLogin: () => void;
  onSignOut: () => void;
}

export default function Navbar({
  userEmail,
  profile,
  campaignState,
  activeTab,
  onSelectTab,
  onDiscordLogin,
  onSignOut,
}: NavbarProps) {
  const cap = getActivePointsLimit(
    campaignState.current_phase,
    campaignState.final_conflict_active
  );

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
    { id: "overview", label: "Campaign & Tiles", icon: <Flame className="w-4 h-4" /> },
    { id: "forces", label: "Crusade Forces", icon: <Users className="w-4 h-4" /> },
    { id: "setup", label: "Match Setup", icon: <Swords className="w-4 h-4" /> },
    { id: "live", label: "Live Table", icon: <Shield className="w-4 h-4" /> },
    { id: "postbattle", label: "Post-Battle", icon: <Trophy className="w-4 h-4" /> },
    {
      id: "admin",
      label: "Admin DB",
      icon: <Shield className="w-4 h-4 text-amber-400" />,
      adminOnly: true,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-ash-700 bg-ash-900/95 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold">
            11E
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {campaignState.campaign_name}
              </h1>
              <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                {campaignState.final_conflict_active
                  ? "Final Conflict • 3000 pts"
                  : `Phase ${campaignState.current_phase} • ${cap} pts`}
              </span>
            </div>
            <p className="text-xs text-gray-400">
              Territory Dominance • Gatebreakers vs. Marauders vs. Desecrators
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1.5 flex-wrap">
          {navItems
            .filter((item) => !item.adminOnly || profile?.is_admin)
            .map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs sm:text-sm font-medium transition ${
                    active
                      ? "bg-amber-500 text-gray-950 font-semibold"
                      : "bg-ash-800 text-gray-300 hover:bg-ash-700 hover:text-white border border-ash-700"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
        </nav>

        <div className="flex items-center gap-2.5">
          {profile ? (
            <>
              <div className="flex items-center gap-2 bg-ash-800 border border-ash-700 px-2.5 py-1 rounded">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name}
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 text-xs flex items-center justify-center font-bold">
                    {profile.display_name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="text-xs">
                  <div className="font-semibold text-white flex items-center gap-1">
                    {profile.display_name}
                    {profile.is_admin && (
                      <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-[10px]">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <div className="text-gray-400">
                    {profile.alliance ?? "Unassigned"}
                  </div>
                </div>
              </div>
              <button
                onClick={onSignOut}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded text-xs bg-ash-800 hover:bg-ash-700 text-gray-300 border border-ash-700"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <button
              onClick={onDiscordLogin}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs sm:text-sm font-semibold bg-[#5865F2] hover:bg-[#4752C4] text-white transition"
            >
              <LogIn className="w-4 h-4" />
              {userEmail ? "Complete Profile" : "Sign in with Discord"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
