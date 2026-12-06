"use client";

import React, { useState } from "react";
import { Shield, Sparkles } from "lucide-react";
import { Alliance, Profile } from "@/types/crusade";
import { ALLIANCES } from "@/lib/crusadeRules";

interface OnboardingModalProps {
  profile: Profile;
  onComplete: (data: {
    alliance: Alliance;
    forceName: string;
    faction: string;
    supplyLimit: number;
    requisitionPoints: number;
  }) => Promise<void>;
}

export default function OnboardingModal({ profile, onComplete }: OnboardingModalProps) {
  const [alliance, setAlliance] = useState<Alliance>(profile.alliance ?? "Gatebreakers");
  const [forceName, setForceName] = useState<string>(`${profile.display_name}'s Crusade`);
  const [faction, setFaction] = useState<string>("Adeptus Custodes");
  const [supplyLimit, setSupplyLimit] = useState<number>(1000);
  const [requisitionPoints, setRequisitionPoints] = useState<number>(5);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forceName.trim()) {
      setError("Please enter a Crusade Force Name.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onComplete({
        alliance,
        forceName: forceName.trim(),
        faction: faction.trim() || "Unaligned",
        supplyLimit: Number(supplyLimit) || 1000,
        requisitionPoints: Number(requisitionPoints) || 5,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to initialize Crusade Force.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-xl bg-ash-900 border border-ash-700 p-6 shadow-2xl">
        <div className="flex items-center gap-2.5 mb-2">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <h2 className="text-xl font-bold text-white">
            Welcome to Armageddon, {profile.display_name}
          </h2>
        </div>
        <p className="text-sm text-gray-400 mb-5">
          Select your campaign Alliance and initialize your Order of Battle (default 1000 Supply Limit, 5 RP).
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Choose Alliance
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {ALLIANCES.map((a) => {
                const selected = alliance === a.name;
                return (
                  <button
                    key={a.name}
                    type="button"
                    onClick={() => setAlliance(a.name)}
                    className={`p-3 rounded-lg border text-left transition ${
                      selected
                        ? `${a.colorClass} ring-2 ring-amber-400/60`
                        : "bg-ash-800 border-ash-700 text-gray-300 hover:bg-ash-700"
                    }`}
                  >
                    <div className="font-bold text-sm flex items-center gap-1.5">
                      <Shield className="w-4 h-4" />
                      {a.name}
                    </div>
                    <div className="text-xs opacity-80 mt-0.5">{a.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Crusade Force Name
              </label>
              <input
                type="text"
                value={forceName}
                onChange={(e) => setForceName(e.target.value)}
                className="w-full rounded bg-ash-800 border border-ash-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Primary Faction
              </label>
              <input
                type="text"
                value={faction}
                onChange={(e) => setFaction(e.target.value)}
                className="w-full rounded bg-ash-800 border border-ash-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Initial Supply Limit
              </label>
              <input
                type="number"
                min={500}
                step={50}
                value={supplyLimit}
                onChange={(e) => setSupplyLimit(Number(e.target.value))}
                className="w-full rounded bg-ash-800 border border-ash-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Initial Requisition Points (RP)
              </label>
              <input
                type="number"
                min={0}
                value={requisitionPoints}
                onChange={(e) => setRequisitionPoints(Number(e.target.value))}
                className="w-full rounded bg-ash-800 border border-ash-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded bg-rose-950/60 border border-rose-500/40 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-sm transition disabled:opacity-50"
          >
            {submitting ? "Initializing Order of Battle..." : "Enter Armageddon Crusade"}
          </button>
        </form>
      </div>
    </div>
  );
}
