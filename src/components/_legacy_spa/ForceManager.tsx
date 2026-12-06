"use client";

import React, { useMemo, useState } from "react";
import {
  Upload,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Award,
  Skull,
  Sparkles,
  Wrench,
  ShieldPlus,
} from "lucide-react";
import {
  CampaignState,
  CrusadeForce,
  Profile,
  UnitRecord,
} from "@/types/crusade";
import {
  parseNewRecruitJson,
  ParsedNewRecruitRoster,
  ParsedUnit,
} from "@/lib/newRecruitParser";
import {
  calculateRank,
  calculateUnitCrusadePoints,
  clampUnitXp,
  freshRecruitsCostFromHonours,
  getActivePointsLimit,
} from "@/lib/crusadeRules";

interface ForceManagerProps {
  currentUserId: string | null;
  profile: Profile | null;
  campaignState: CampaignState;
  forces: CrusadeForce[];
  units: UnitRecord[];
  onImportUnits: (
    forceId: string,
    selectedParsed: ParsedUnit[],
    rosterMeta: ParsedNewRecruitRoster
  ) => Promise<void>;
  onUpdateUnit: (unitId: string, patch: Partial<UnitRecord>) => Promise<void>;
  onUpdateForce: (forceId: string, patch: Partial<CrusadeForce>) => Promise<void>;
  onCreateForce: (payload: {
    force_name: string;
    alliance: CrusadeForce["alliance"];
    faction: string;
    supply_limit: number;
    requisition_points: number;
  }) => Promise<void>;
}

export default function ForceManager({
  currentUserId,
  profile,
  campaignState,
  forces,
  units,
  onImportUnits,
  onUpdateUnit,
  onUpdateForce,
  onCreateForce,
}: ForceManagerProps) {
  const [selectedForceId, setSelectedForceId] = useState<string>(forces[0]?.id ?? "");
  const activeForce = useMemo(
    () => forces.find((f) => f.id === selectedForceId) ?? forces[0] ?? null,
    [forces, selectedForceId]
  );

  const forceUnits = useMemo(
    () => units.filter((u) => u.force_id === activeForce?.id),
    [units, activeForce]
  );

  const totalOrderOfBattlePts = useMemo(
    () => forceUnits.reduce((sum, u) => sum + u.total_pts, 0),
    [forceUnits]
  );

  const [rawJson, setRawJson] = useState<string>("");
  const [parsedRoster, setParsedRoster] = useState<ParsedNewRecruitRoster | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"oob" | "verify">("oob");
  const [selectedSourceIds, setSelectedSourceIds] = useState<Record<string, boolean>>({});
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  const [newForceName, setNewForceName] = useState("");
  const [newForceFaction, setNewForceFaction] = useState("Adeptus Custodes");

  const phaseCap = getActivePointsLimit(
    campaignState.current_phase,
    campaignState.final_conflict_active
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      setRawJson(text);
      runParse(text);
    };
    reader.readAsText(file);
  };

  const runParse = (text: string) => {
    setParseError(null);
    setBusyMessage(null);
    try {
      const result = parseNewRecruitJson(text);
      setParsedRoster(result);
      const initialSel: Record<string, boolean> = {};
      [...result.units, ...result.unboundAdversaries].forEach((u) => {
        initialSel[u.sourceId] = true;
      });
      setSelectedSourceIds(initialSel);
    } catch (err: unknown) {
      setParsedRoster(null);
      setParseError(err instanceof Error ? err.message : "Failed to parse JSON.");
    }
  };

  const handleConfirmImport = async () => {
    if (!activeForce || !parsedRoster) return;
    const allParsed = [...parsedRoster.units, ...parsedRoster.unboundAdversaries];
    const chosen = allParsed.filter((u) => selectedSourceIds[u.sourceId]);
    if (chosen.length === 0) {
      setParseError("Select at least one unit to add to your Order of Battle.");
      return;
    }
    setBusyMessage("Importing units into Order of Battle...");
    try {
      await onImportUnits(activeForce.id, chosen, parsedRoster);
      setBusyMessage(`Added ${chosen.length} unit(s) to ${activeForce.force_name}.`);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : "Import failed.");
      setBusyMessage(null);
    }
  };

  const munitoriumFree =
    Boolean(activeForce) &&
    campaignState.munitorium_owner === activeForce?.alliance;

  const [selectedCardUnitId, setSelectedCardUnitId] = useState<string>("");
  const selectedCardUnit =
    forceUnits.find((u) => u.id === selectedCardUnitId) ?? forceUnits[0] ?? null;

  const handleRequisition = async (
    kind: "supply" | "fresh_recruits" | "renowned_heroes" | "repair" | "rearm",
    targetUnit?: UnitRecord
  ) => {
    if (!activeForce) return;
    setParseError(null);

    if (kind === "supply") {
      if (activeForce.requisition_points < 1) {
        setParseError("Requires 1 RP for Increase Supply Limit.");
        return;
      }
      await onUpdateForce(activeForce.id, {
        requisition_points: activeForce.requisition_points - 1,
        supply_limit: activeForce.supply_limit + 200,
      });
      setBusyMessage("+200 Supply Limit added (1 RP spent).");
      return;
    }

    if (kind === "rearm") {
      const cost = munitoriumFree ? 0 : 1;
      if (activeForce.requisition_points < cost) {
        setParseError(`Requires ${cost} RP for Rearm and Resupply.`);
        return;
      }
      await onUpdateForce(activeForce.id, {
        requisition_points: activeForce.requisition_points - cost,
      });
      setBusyMessage(
        munitoriumFree
          ? "Rearm and Resupply applied for 0 RP (Munitorium Controlled)!"
          : "Rearm and Resupply applied (1 RP spent)."
      );
      return;
    }

    if (!targetUnit) {
      setParseError("Select a unit card below first for this Requisition.");
      return;
    }

    if (kind === "fresh_recruits") {
      const cost = freshRecruitsCostFromHonours(targetUnit.battle_honours.length);
      if (activeForce.requisition_points < cost) {
        setParseError(`Requires ${cost} RP for Fresh Recruits on ${targetUnit.name}.`);
        return;
      }
      await onUpdateForce(activeForce.id, {
        requisition_points: activeForce.requisition_points - cost,
      });
      await onUpdateUnit(targetUnit.id, {
        battle_honours: [...targetUnit.battle_honours, "Fresh Recruits Honour"],
        crusade_points: calculateUnitCrusadePoints(
          [...targetUnit.battle_honours, "Fresh Recruits Honour"],
          targetUnit.keywords
        ),
      });
      setBusyMessage(`Fresh Recruits applied to ${targetUnit.name} (${cost} RP).`);
    } else if (kind === "renowned_heroes") {
      if (activeForce.requisition_points < 1) {
        setParseError("Requires 1 RP for Renowned Heroes.");
        return;
      }
      const nextHonours = [...targetUnit.battle_honours, "Renowned Hero Trait"];
      await onUpdateForce(activeForce.id, {
        requisition_points: activeForce.requisition_points - 1,
      });
      await onUpdateUnit(targetUnit.id, {
        battle_honours: nextHonours,
        crusade_points: calculateUnitCrusadePoints(nextHonours, targetUnit.keywords),
      });
      setBusyMessage(`Renowned Heroes granted to ${targetUnit.name} (1 RP).`);
    } else if (kind === "repair") {
      if (activeForce.requisition_points < 1) {
        setParseError("Requires 1 RP for Repair and Recuperate.");
        return;
      }
      await onUpdateForce(activeForce.id, {
        requisition_points: activeForce.requisition_points - 1,
      });
      await onUpdateUnit(targetUnit.id, {
        battle_scars: [],
      });
      setBusyMessage(`Battle Scars cleared on ${targetUnit.name} via Repair & Recuperate (1 RP).`);
    }
  };

  const isOwner = Boolean(
    currentUserId && activeForce && activeForce.user_id === currentUserId
  );

  const musterCheck = useMemo(() => {
    if (!parsedRoster || !activeForce) return null;
    const issues: string[] = [];
    if (parsedRoster.totalPoints > phaseCap) {
      issues.push(
        `Roster total (${parsedRoster.totalPoints} pts) exceeds active Phase cap (${phaseCap} pts).`
      );
    }
    if (parsedRoster.totalPoints > activeForce.supply_limit) {
      issues.push(
        `Roster total (${parsedRoster.totalPoints} pts) exceeds Order of Battle Supply Limit (${activeForce.supply_limit} pts).`
      );
    }
    const oobNames = new Set(
      forceUnits.map((u) => (u.custom_name || u.name).toLowerCase())
    );
    const missingFromOob = parsedRoster.units.filter(
      (u) => !oobNames.has((u.customName || u.name).toLowerCase())
    );
    if (missingFromOob.length > 0) {
      issues.push(
        `${missingFromOob.length} unit(s) not found in Order of Battle: ${missingFromOob
          .map((m) => m.customName || m.name)
          .join(", ")}`
      );
    }
    return { valid: issues.length === 0, issues };
  }, [parsedRoster, activeForce, phaseCap, forceUnits]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-ash-900 border border-ash-700 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {forces.map((f) => (
            <button
              key={f.id}
              onClick={() => setSelectedForceId(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium border transition ${
                activeForce?.id === f.id
                  ? "bg-amber-500 text-gray-950 border-amber-400 font-bold"
                  : "bg-ash-800 text-gray-300 border-ash-700 hover:bg-ash-700"
              }`}
            >
              {f.force_name} <span className="opacity-75">({f.alliance})</span>
            </button>
          ))}
        </div>

        {currentUserId && profile?.alliance && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newForceName.trim()) return;
              await onCreateForce({
                force_name: newForceName.trim(),
                alliance: profile.alliance!,
                faction: newForceFaction.trim() || "Unaligned",
                supply_limit: 1000,
                requisition_points: 5,
              });
              setNewForceName("");
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="New Crusade Force name..."
              value={newForceName}
              onChange={(e) => setNewForceName(e.target.value)}
              className="rounded bg-ash-800 border border-ash-700 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Faction"
              value={newForceFaction}
              onChange={(e) => setNewForceFaction(e.target.value)}
              className="w-32 rounded bg-ash-800 border border-ash-700 px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-ash-700 hover:bg-ash-600 text-xs font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Force
            </button>
          </form>
        )}
      </div>

      {activeForce && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-xl bg-ash-900 border border-ash-700 p-4 space-y-2">
              <div className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                Order of Battle Summary
              </div>
              <div className="text-lg font-bold text-white">{activeForce.force_name}</div>
              <div className="text-xs text-gray-300">
                Faction: <strong>{activeForce.faction}</strong> • Alliance:{" "}
                <strong>{activeForce.alliance}</strong>
              </div>
              {activeForce.detachment && (
                <div className="text-xs text-amber-300">
                  Detachment: {activeForce.detachment} ({activeForce.detachment_points} DP)
                </div>
              )}
              <div className="pt-2 border-t border-ash-800 flex flex-wrap gap-3 text-xs">
                <span>
                  Supply Used: <strong>{totalOrderOfBattlePts}</strong> /{" "}
                  <strong>{activeForce.supply_limit}</strong> pts
                </span>
                <span>
                  RP Bank: <strong className="text-amber-400">{activeForce.requisition_points} RP</strong>
                </span>
                <span>
                  Record: <strong>{activeForce.victories}W</strong> ({activeForce.battles_played} battles)
                </span>
              </div>
            </div>

            <div className="lg:col-span-2 rounded-xl bg-ash-900 border border-ash-700 p-4">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Crusade Requisitions
                </h3>
                {munitoriumFree && (
                  <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Munitorium Controlled: Rearm & Resupply is 0 RP!
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={!isOwner}
                  onClick={() => handleRequisition("supply")}
                  className="px-3 py-1.5 rounded bg-ash-800 hover:bg-ash-700 disabled:opacity-40 border border-ash-700 text-xs text-white font-medium"
                >
                  Increase Supply Limit (+200 pts, 1 RP)
                </button>
                <button
                  disabled={!isOwner}
                  onClick={() => handleRequisition("rearm")}
                  className="px-3 py-1.5 rounded bg-ash-800 hover:bg-ash-700 disabled:opacity-40 border border-ash-700 text-xs text-white font-medium"
                >
                  Rearm and Resupply ({munitoriumFree ? "0 RP" : "1 RP"})
                </button>
                <button
                  disabled={!isOwner || !selectedCardUnit}
                  onClick={() => handleRequisition("fresh_recruits", selectedCardUnit ?? undefined)}
                  className="px-3 py-1.5 rounded bg-ash-800 hover:bg-ash-700 disabled:opacity-40 border border-ash-700 text-xs text-white font-medium"
                >
                  Fresh Recruits (
                  {selectedCardUnit
                    ? `${freshRecruitsCostFromHonours(selectedCardUnit.battle_honours.length)} RP`
                    : "1-4 RP"}
                  )
                </button>
                <button
                  disabled={!isOwner || !selectedCardUnit}
                  onClick={() => handleRequisition("renowned_heroes", selectedCardUnit ?? undefined)}
                  className="px-3 py-1.5 rounded bg-ash-800 hover:bg-ash-700 disabled:opacity-40 border border-ash-700 text-xs text-white font-medium"
                >
                  Renowned Heroes (1 RP)
                </button>
                <button
                  disabled={!isOwner || !selectedCardUnit}
                  onClick={() => handleRequisition("repair", selectedCardUnit ?? undefined)}
                  className="px-3 py-1.5 rounded bg-ash-800 hover:bg-ash-700 disabled:opacity-40 border border-ash-700 text-xs text-white font-medium"
                >
                  Repair and Recuperate (1 RP)
                </button>
              </div>
              {selectedCardUnit && (
                <p className="text-xs text-gray-400 mt-2">
                  Target Unit for Unit Requisitions:{" "}
                  <strong className="text-amber-300">
                    {selectedCardUnit.custom_name || selectedCardUnit.name}
                  </strong>
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-ash-900 border border-ash-700 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Upload className="w-4 h-4 text-amber-400" />
                  11th Edition New Recruit (.json) Roster Parser
                </h3>
                <p className="text-xs text-gray-400">
                  Upload or paste a New Recruit 11e .json export to import units/Unbound Adversaries or verify a mustered list.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode("oob")}
                  className={`px-3 py-1.5 rounded text-xs font-semibold ${
                    importMode === "oob"
                      ? "bg-amber-500 text-gray-950"
                      : "bg-ash-800 text-gray-300 border border-ash-700"
                  }`}
                >
                  Add to Order of Battle
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode("verify")}
                  className={`px-3 py-1.5 rounded text-xs font-semibold ${
                    importMode === "verify"
                      ? "bg-amber-500 text-gray-950"
                      : "bg-ash-800 text-gray-300 border border-ash-700"
                  }`}
                >
                  Verify Mustered List
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="text-xs text-gray-300 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-amber-500 file:text-gray-950 hover:file:bg-amber-400"
              />
              {rawJson && (
                <button
                  type="button"
                  onClick={() => runParse(rawJson)}
                  className="px-3 py-1.5 rounded bg-ash-800 hover:bg-ash-700 text-xs font-semibold text-white border border-ash-700"
                >
                  Re-Parse JSON
                </button>
              )}
            </div>

            <textarea
              rows={4}
              placeholder="Paste New Recruit 11th Edition JSON here..."
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              className="w-full rounded-lg bg-ash-950 border border-ash-700 p-3 text-xs font-mono text-gray-200 focus:outline-none focus:border-amber-500"
            />

            {parseError && (
              <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {parseError}
              </div>
            )}

            {busyMessage && (
              <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {busyMessage}
              </div>
            )}

            {parsedRoster && (
              <div className="rounded-lg bg-ash-800/70 border border-ash-700 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ash-700 pb-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {parsedRoster.rosterName} — {parsedRoster.totalPoints} pts
                    </div>
                    <div className="text-xs text-gray-400">
                      Faction: {parsedRoster.faction} • Detachments:{" "}
                      {parsedRoster.detachments
                        .map((d) => `${d.name} (${d.detachmentPoints} DP)`)
                        .join(", ") || "None"}{" "}
                      ({parsedRoster.totalDetachmentPoints} Total DP) • Disposition:{" "}
                      {parsedRoster.forceDisposition || "N/A"} • Armageddon:{" "}
                      {parsedRoster.armageddonEnabled ? "Enabled" : "Not Flagged"}
                    </div>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded bg-ash-900 text-amber-300 border border-ash-700">
                    {parsedRoster.units.length} Units • {parsedRoster.unboundAdversaries.length} Unbound Adversaries
                  </span>
                </div>

                {importMode === "verify" && musterCheck && (
                  <div
                    className={`p-3 rounded border text-xs ${
                      musterCheck.valid
                        ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-200"
                        : "bg-amber-950/40 border-amber-500/40 text-amber-200"
                    }`}
                  >
                    <div className="font-bold mb-1">
                      {musterCheck.valid
                        ? "Mustered List Verified Against Supply Limit & Phase Cap!"
                        : "Muster Verification Warnings:"}
                    </div>
                    {musterCheck.issues.map((issue, idx) => (
                      <div key={idx}>• {issue}</div>
                    ))}
                  </div>
                )}

                {importMode === "oob" && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                      {[...parsedRoster.units, ...parsedRoster.unboundAdversaries].map(
                        (u) => (
                          <label
                            key={u.sourceId}
                            className="flex items-start gap-2.5 p-2.5 rounded bg-ash-900 border border-ash-700 cursor-pointer text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(selectedSourceIds[u.sourceId])}
                              onChange={(e) =>
                                setSelectedSourceIds((prev) => ({
                                  ...prev,
                                  [u.sourceId]: e.target.checked,
                                }))
                              }
                              className="mt-0.5 accent-amber-500"
                            />
                            <div className="flex-1">
                              <div className="font-bold text-white">
                                {u.customName || u.name}{" "}
                                <span className="text-amber-400">({u.totalPts} pts)</span>
                              </div>
                              <div className="text-gray-400">
                                {u.name} • {u.rank} ({u.xp} XP, {u.crusadePoints} CP)
                              </div>
                              {u.attachedToName && (
                                <div className="text-sky-300">
                                  Leading: {u.attachedToName}
                                </div>
                              )}
                              {u.isUnboundAdversary && (
                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-500/40 text-[10px]">
                                  Unbound Adversary
                                </span>
                              )}
                            </div>
                          </label>
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!isOwner}
                      onClick={handleConfirmImport}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 font-bold text-xs sm:text-sm"
                    >
                      {isOwner
                        ? "Add Selected Units to Order of Battle"
                        : "Select Your Own Force to Import"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-base font-bold text-white mb-3">
              Digital Crusade Cards ({forceUnits.length})
            </h3>
            {forceUnits.length === 0 ? (
              <div className="rounded-xl bg-ash-900 border border-ash-700 p-6 text-center text-xs text-gray-400">
                No units in this Order of Battle yet. Use the 11e New Recruit .json parser above to import units.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {forceUnits.map((unit) => {
                  const isSelected = selectedCardUnit?.id === unit.id;
                  return (
                    <div
                      key={unit.id}
                      onClick={() => setSelectedCardUnitId(unit.id)}
                      className={`rounded-xl bg-ash-900 border p-4 cursor-pointer transition space-y-2.5 ${
                        isSelected
                          ? "border-amber-400 ring-1 ring-amber-400/50"
                          : "border-ash-700 hover:border-ash-600"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-white text-sm">
                            {unit.custom_name || unit.name}
                          </div>
                          {unit.custom_name && (
                            <div className="text-xs text-gray-400">{unit.name}</div>
                          )}
                        </div>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          {unit.total_pts} pts
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-ash-800 text-amber-300 border border-ash-700 font-semibold">
                          {unit.rank} • {unit.xp} XP
                        </span>
                        <span className="px-2 py-0.5 rounded bg-ash-800 text-gray-200 border border-ash-700">
                          {unit.crusade_points} CP
                        </span>
                        {unit.is_unbound_adversary && (
                          <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-500/40">
                            Unbound Adversary
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-gray-300 flex gap-3">
                        <span>Battles: <strong>{unit.battles_played}</strong></span>
                        <span>Survived: <strong>{unit.battles_survived}</strong></span>
                        <span>Kills: <strong>{unit.kills}</strong></span>
                      </div>

                      {unit.attached_to_name && (
                        <div className="text-xs text-sky-300">
                          Leading: <strong>{unit.attached_to_name}</strong>
                        </div>
                      )}

                      {unit.battle_honours.length > 0 && (
                        <div className="text-xs text-emerald-300 flex items-start gap-1">
                          <Award className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>Honours: {unit.battle_honours.join(", ")}</span>
                        </div>
                      )}

                      {unit.relics.length > 0 && (
                        <div className="text-xs text-amber-300 flex items-start gap-1">
                          <Wrench className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>Relics: {unit.relics.join(", ")}</span>
                        </div>
                      )}

                      {unit.battle_scars.length > 0 && (
                        <div className="text-xs text-rose-300 flex items-start gap-1">
                          <Skull className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>Scars: {unit.battle_scars.join(", ")}</span>
                        </div>
                      )}

                      {isOwner && (
                        <div className="pt-2 border-t border-ash-800 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextXp = clampUnitXp(unit.xp + 1, unit.keywords);
                              onUpdateUnit(unit.id, {
                                xp: nextXp,
                                rank: calculateRank(nextXp, unit.keywords),
                              });
                            }}
                            className="px-2 py-1 rounded bg-ash-800 hover:bg-ash-700 text-[11px] text-gray-200 border border-ash-700"
                          >
                            +1 XP
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextHonours = [...unit.battle_honours, "Battle Trait"];
                              onUpdateUnit(unit.id, {
                                battle_honours: nextHonours,
                                crusade_points: calculateUnitCrusadePoints(
                                  nextHonours,
                                  unit.keywords
                                ),
                              });
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded bg-ash-800 hover:bg-ash-700 text-[11px] text-amber-300 border border-ash-700"
                          >
                            <ShieldPlus className="w-3 h-3" />
                            +Honour
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
