import React from "react";
import { createClient } from "@/utils/supabase/server";
import CrusadeAppClient from "@/components/CrusadeAppClient";
import {
  CampaignState,
  CrusadeForce,
  MatchRecord,
  MissionRecord,
  Profile,
  UnitRecord,
} from "@/types/crusade";

export const dynamic = "force-dynamic";

const DEFAULT_CAMPAIGN_STATE: CampaignState = {
  id: 1,
  campaign_name: "Armageddon Crusade — 11th Edition",
  current_phase: 1,
  final_conflict_active: false,
  munitorium_owner: "Gatebreakers",
  comms_center_owner: "Marauders",
  launch_tower_owner: "Desecrators",
  crash_landing_owner: "Gatebreakers",
  hellscape_rules: [
    {
      id: "ash-storms",
      title: "Ash-Choked Skies",
      effect:
        "Visibility beyond 24\" is reduced unless targeting TITANIC or AIRCRAFT units.",
    },
  ],
  agendas: [
    {
      id: "ag-1",
      name: "Securing the Ash Wastes",
      xpReward: 2,
      description: "Score Primary objectives in at least two distinct Battle Rounds.",
    },
    {
      id: "ag-2",
      name: "Hunt the Champion",
      xpReward: 3,
      description: "Destroy an enemy CHARACTER or MONSTER/VEHICLE unit.",
    },
  ],
  updated_at: new Date().toISOString(),
};

export default async function HomePage() {
  let userId: string | null = null;
  let userEmail: string | null = null;
  let profile: Profile | null = null;
  let campaignState: CampaignState = DEFAULT_CAMPAIGN_STATE;
  let missions: MissionRecord[] = [];
  let forces: CrusadeForce[] = [];
  let units: UnitRecord[] = [];
  let matches: MatchRecord[] = [];

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    userId = user?.id ?? null;
    userEmail = user?.email ?? null;

    if (user) {
      const { data: profData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      if (profData) {
        profile = profData as Profile;
      }
    }

    const [{ data: csData }, { data: mData }, { data: fData }, { data: uData }, { data: matchData }] =
      await Promise.all([
        supabase.from("campaign_state").select("*").eq("id", 1).single(),
        supabase.from("missions").select("*").order("phase").order("roll_code"),
        supabase.from("crusade_forces").select("*").order("created_at", { ascending: false }),
        supabase.from("units").select("*").order("created_at", { ascending: false }),
        supabase.from("matches").select("*").order("created_at", { ascending: false }),
      ]);

    if (csData) campaignState = csData as CampaignState;
    if (mData) missions = mData as MissionRecord[];
    if (fData) forces = fData as CrusadeForce[];
    if (uData) units = uData as UnitRecord[];
    if (matchData) matches = matchData as MatchRecord[];
  } catch {
    // Fallback to clean initial state if Supabase is unconfigured or schema not yet applied
  }

  return (
    <CrusadeAppClient
      initialUserId={userId}
      initialUserEmail={userEmail}
      initialProfile={profile}
      initialCampaignState={campaignState}
      initialMissions={missions}
      initialForces={forces}
      initialUnits={units}
      initialMatches={matches}
    />
  );
}
