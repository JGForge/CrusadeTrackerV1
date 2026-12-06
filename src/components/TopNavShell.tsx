"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Flame,
  Users,
  Swords,
  Shield,
  ChevronUp,
  ChevronDown,
  Eye,
  LogOut,
  LogIn,
} from "lucide-react";
import { useViewMode } from "@/context/ViewModeContext";
import { createClient } from "@/lib/supabase/client";

export function TopNavShell() {
  const pathname = usePathname();
  const supabase = createClient();
  const {
    profile,
    isActualAdmin,
    effectiveAdmin,
    adminViewEnabled,
    setAdminViewEnabled,
    navCollapsed,
    setNavCollapsed,
  } = useViewMode();

  const handleSignIn = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const navItems = [
    { href: "/", label: "Campaign & Tiles", icon: Flame, match: (p: string) => p === "/" },
    { href: "/forces", label: "Crusade Forces", icon: Users, match: (p: string) => p.startsWith("/forces") },
    { href: "/matches/setup", label: "Match Setup", icon: Swords, match: (p: string) => p === "/matches/setup" },
  ];

  if (effectiveAdmin) {
    navItems.push({
      href: "/admin",
      label: "Admin DB",
      icon: Shield,
      match: (p: string) => p.startsWith("/admin"),
    });
  }

  return (
    <header className="sticky top-0 z-40 w-full bg-[#111318] border-b border-zinc-800/90 shadow-lg">
      {!navCollapsed && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-sm">
                11E
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold text-zinc-100 tracking-tight">
                    Armageddon Crusade — 11th Edition
                  </h1>
                  <span className="hidden sm:inline-block px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                    Territory Dominance
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  Gatebreakers vs. Marauders vs. Desecrators
                </p>
              </div>
            </div>

            {/* Right Controls: Admin View Toggle + Auth */}
            <div className="flex items-center gap-2 sm:gap-3">
              {isActualAdmin && (
                <button
                  type="button"
                  onClick={() => setAdminViewEnabled(!adminViewEnabled)}
                  title="Toggle between Admin View and standard Player View"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    adminViewEnabled
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                      : "bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-500"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{adminViewEnabled ? "Admin View: ON" : "Player View"}</span>
                </button>
              )}

              {profile ? (
                <div className="flex items-center gap-2 bg-zinc-900/90 border border-zinc-800 rounded-lg px-2.5 py-1">
                  <div className="text-right">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                      <span>{profile.discord_username || "Commander"}</span>
                      {effectiveAdmin && (
                        <span className="px-1.5 py-0.2 text-[10px] font-bold rounded bg-amber-500 text-zinc-950">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400">{profile.alliance}</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="ml-1 p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in with Discord</span>
                </button>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    active
                      ? "bg-amber-500 text-zinc-950 shadow"
                      : "bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {/* Slim Collapse / Expand Strip for Mobile & Desktop */}
      <button
        type="button"
        onClick={() => setNavCollapsed(!navCollapsed)}
        aria-label={navCollapsed ? "Expand navigation bar" : "Collapse navigation bar"}
        className="w-full h-5 bg-zinc-950 hover:bg-zinc-900 border-t border-zinc-800/80 flex items-center justify-center text-zinc-400 hover:text-amber-400 transition cursor-pointer"
      >
        {navCollapsed ? (
          <div className="flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase">
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Show Menu</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </div>
        ) : (
          <ChevronUp className="w-3.5 h-3.5" />
        )}
      </button>
    </header>
  );
}
