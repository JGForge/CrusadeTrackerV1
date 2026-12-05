"use client";

import React, { useCallback, useState } from "react";
import {
  Alliance,
  CampaignState,
  CrusadeForce,
  MatchLiveState,
  MatchRecord,
  MissionRecord,
  Profile,
  UnitRecord,
} from "@/types/crusade";
import { createClient } from "@/utils/supabase/client";
import Navbar, { ActiveTab } from "./Navbar";
import OnboardingModal from "./OnboardingModal";
import CampaignOverview from "./CampaignOverview";
import ForceManager from "./ForceManager";
import MatchSetupWizard from "./MatchSetupWizard";
import LiveTableCompanion from "./LiveTableCompanion";
import PostBattleWizard from "./PostBattleWizard";
import AdminPanel from "./AdminPanel";
import { ParsedNewRecruitRoster, ParsedUnit } from "@/lib/newRecruitParser";

interface CrusadeAppClientProps {
  initialUserId: string | null;
  initialUserEmail: string | null;
  initialProfile: Profile | null;
  initialCampaignState: CampaignState;
  initialMissions: MissionRecord[];
  initialForces: CrusadeForce[];
  initialUnits: UnitRecord[];
  initialMatches: MatchRecord[];
}

export default function CrusadeAppClient({
  initialUserId,
  initialUserEmail,
  initialProfile,
  initialCampaignState,
  initialMissions,
  initialForces,
  initialUnits,
  initialMatches,
}: CrusadeAppClientProps) {
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(initialUserId);
  const [userEmail] = useState<string | null>(initialUserEmail);
  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [campaignState, setCampaignState] = useState<CampaignState>(initialCampaignState);
  const [missions, setMissions] = useState<MissionRecord[]>(initialMissions);
  const [forces, setForces] = useState<CrusadeForce[]>(initialForces);
  const [units, setUnits] = useState<UnitRecord[]>(initialUnits);
  const [matches, setMatches] = useState<MatchRecord[]>(initialMatches);

  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(
    initialMatches[0]?.id ?? null
  );

  const refreshAllData = useCallback(async () => {
    const [
      { data: cs },
      { data: ms },
      { data: fs },
      { data: us },
      { data: mt },
    ] = await Promise.all([
      supabase.from("campaign_state").select("*").eq("id", 1).single(),
      supabase.from("missions").select("*").order("phase").order("roll_code"),
      supabase.from("crusade_forces").select("*").order("created_at", { ascending: false }),
      supabase.from("units").select("*").order("created_at", { ascending: false }),
      supabase.from("matches").select("*").order("created_at", { ascending: false }),
    ]);

    if (cs) setCampaignState(cs as CampaignState);
    if (ms) setMissions(ms as MissionRecord[]);
    if (fs) setForces(fs as CrusadeForce[]);
    if (us) setUnits(us as UnitRecord[]);
    if (mt) setMatches(mt as MatchRecord[]);
  }, [supabase]);

  const handleDiscordLogin = async () => {
    const redirectTo = `${window.location.origin}/auth/callback`;
    await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo,
      },
    });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUserId(null);
    setProfile(null);
  };

  const needsOnboarding = Boolean(
    userId && profile && (!profile.alliance || forces.every((f) => f.user_id !== userId))
  );

  const handleCompleteOnboarding = async (data: {
    alliance: Alliance;
    forceName: string;
    faction: string;
    supplyLimit: number;
    requisitionPoints: number;
  }) => {
    if (!userId || !profile) return;

    const { error: profErr } = await supabase
      .from("profiles")
      .update({
        alliance: data.alliance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (profErr) throw profErr;

    const { data: createdForce, error: forceErr } = await supabase
      .from("crusade_forces")
      .insert({
        user_id: userId,
        force_name: data.forceName,
        alliance: data.alliance,
        faction: data.faction,
        supply_limit: data.supplyLimit,
        requisition_points: data.requisitionPoints,
      })
      .select()
      .single();

    if (forceErr) throw forceErr;

    setProfile({ ...profile, alliance: data.alliance });
    if (createdForce) {
      setForces((prev) => [createdForce as CrusadeForce, ...prev]);
    }
  };

  const handleCreateForce = async (payload: {
    force_name: string;
    alliance: Alliance;
    faction: string;
    supply_limit: number;
    requisition_points: number;
  }) => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("crusade_forces")
      .insert({
        user_id: userId,
        ...payload,
      })
      .select()
      .single();

    if (!error && data) {
      setForces((prev) => [data as CrusadeForce, ...prev]);
    }
  };

  const handleImportUnits = async (
    forceId: string,
    selectedParsed: ParsedUnit[],
    rosterMeta: ParsedNewRecruitRoster
  ) => {
    if (!userId) return;
    const rows = selectedParsed.map((u) => ({
      force_id: forceId,
      user_id: userId,
      name: u.name,
      custom_name: u.customName,
      keywords: u.keywords,
      base_pts: u.basePts,
      total_pts: u.totalPts,
      wargear: u.wargear,
      enhancements: u.enhancements,
      crusade_stats: u.crusadeStats,
      attached_to_name: u.attachedToName,
      xp: u.xp,
      rank: u.rank,
      battles_played: u.battlesPlayed,
      battles_survived: u.battlesSurvived,
      kills: u.kills,
      crusade_points: u.crusadePoints,
      battle_honours: u.battleHonours,
      relics: u.relics,
      battle_scars: u.battleScars,
      is_unbound_adversary: u.isUnboundAdversary,
    }));

    const { data: inserted, error } = await supabase
      .from("units")
      .insert(rows)
      .select();

    if (error) throw error;

    await supabase
      .from("crusade_forces")
      .update({
        faction: rosterMeta.faction,
        detachment: rosterMeta.detachments.map((d) => d.name).join(", "),
        detachment_points: rosterMeta.totalDetachmentPoints,
        force_disposition: rosterMeta.forceDisposition,
        armageddon_enabled: rosterMeta.armageddonEnabled,
      })
      .eq("id", forceId);

    if (inserted) {
      setUnits((prev) => [...(inserted as UnitRecord[]), ...prev]);
    }
    await refreshAllData();
  };

  const handleUpdateUnit = async (unitId: string, patch: Partial<UnitRecord>) => {
    const { data, error } = await supabase
      .from("units")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", unitId)
      .select()
      .single();

    if (!error && data) {
      setUnits((prev) => prev.map((u) => (u.id === unitId ? (data as UnitRecord) : u)));
    }
  };

  const handleUpdateForce = async (forceId: string, patch: Partial<CrusadeForce>) => {
    const { data, error } = await supabase
      .from("crusade_forces")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", forceId)
      .select()
      .single();

    if (!error && data) {
      setForces((prev) => prev.map((f) => (f.id === forceId ? (data as CrusadeForce) : f)));
    }
  };

  const handleCreateMatch = async (
    matchPayload: Omit<MatchRecord, "id" | "created_at">
  ): Promise<MatchRecord> => {
    const { data, error } = await supabase
      .from("matches")
      .insert({
        ...matchPayload,
        created_by: userId,
      })
      .select()
      .single();

    if (error) throw error;
    const created = data as MatchRecord;
    setMatches((prev) => [created, ...prev]);
    setSelectedMatchId(created.id);
    setActiveTab("live");
    return created;
  };

  const handleSaveLiveState = async (matchId: string, nextState: MatchLiveState) => {
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, live_state: nextState } : m))
    );
    await supabase
      .from("matches")
      .update({
        live_state: nextState,
        updated_at: new Date().toISOString(),
      })
      .eq("id", matchId);
  };

  const handleApplyPostBattle = async (params: {
    matchId: string;
    unitUpdates: { id: string; patch: Partial<UnitRecord> }[];
    forceUpdates: { id: string; patch: Partial<CrusadeForce> }[];
    summaryText: string;
  }) => {
    for (const u of params.unitUpdates) {
      await supabase
        .from("units")
        .update({ ...u.patch, updated_at: new Date().toISOString() })
        .eq("id", u.id);
    }

    for (const f of params.forceUpdates) {
      await supabase
        .from("crusade_forces")
        .update({ ...f.patch, updated_at: new Date().toISOString() })
        .eq("id", f.id);
    }

    await supabase
      .from("matches")
      .update({
        status: "completed",
        post_battle_summary: { text: params.summaryText },
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.matchId);

    await refreshAllData();
  };

  const selectedMatch =
    matches.find((m) => m.id === selectedMatchId) ?? matches[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-ash-950 text-gray-100">
      <Navbar
        userEmail={userEmail}
        profile={profile}
        campaignState={campaignState}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDiscordLogin={handleDiscordLogin}
        onSignOut={handleSignOut}
      />

      {needsOnboarding && profile && (
        <OnboardingModal
          profile={profile}
          onComplete={handleCompleteOnboarding}
        />
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === "overview" && (
          <CampaignOverview
            campaignState={campaignState}
            forces={forces}
            matches={matches}
            onOpenMatch={(matchId) => {
              setSelectedMatchId(matchId);
              setActiveTab("live");
            }}
            onGoToSetup={() => setActiveTab("setup")}
          />
        )}

        {activeTab === "forces" && (
          <ForceManager
            currentUserId={userId}
            profile={profile}
            campaignState={campaignState}
            forces={forces}
            units={units}
            onImportUnits={handleImportUnits}
            onUpdateUnit={handleUpdateUnit}
            onUpdateForce={handleUpdateForce}
            onCreateForce={handleCreateForce}
          />
        )}

        {activeTab === "setup" && (
          <MatchSetupWizard
            campaignState={campaignState}
            missions={missions}
            forces={forces}
            units={units}
            onCreateMatch={handleCreateMatch}
          />
        )}

        {activeTab === "live" && (
          <LiveTableCompanion
            match={selectedMatch}
            onSaveLiveState={handleSaveLiveState}
            onProceedToPostBattle={(m) => {
              setSelectedMatchId(m.id);
              setActiveTab("postbattle");
            }}
          />
        )}

        {activeTab === "postbattle" && (
          <PostBattleWizard
            match={selectedMatch}
            campaignState={campaignState}
            forces={forces}
            units={units}
            onApplyPostBattle={handleApplyPostBattle}
          />
        )}

        {activeTab === "admin" && (
          <AdminPanel
            profile={profile}
            campaignState={campaignState}
            missions={missions}
            onRefreshData={refreshAllData}
          />
        )}
      </main>
    </div>
  );
}
