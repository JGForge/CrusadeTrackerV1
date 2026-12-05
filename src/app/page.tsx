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
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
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

  return (
    <CrusadeAppClient
      initialUserId={user?.id ?? null}
      initialUserEmail={user?.email ?? null}
      initialProfile={profile}
      initialCampaignState={(csData as CampaignState) ?? DEFAULT_CAMPAIGN_STATE}
      initialMissions={(mData as MissionRecord[]) ?? []}
      initialForces={(fData as CrusadeForce[]) ?? []}
      initialUnits={(uData as UnitRecord[]) ?? []}
      initialMatches={(matchData as MatchRecord[]) ?? []}
    />
  );
}
