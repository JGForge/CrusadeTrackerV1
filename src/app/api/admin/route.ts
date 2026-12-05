import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/utils/supabase/server";
import { EXCLUSIVE_ADMIN_DISCORD_ID } from "@/lib/crusadeRules";

async function verifyExclusiveAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { authorized: false as const, error: "Authentication required." };
  }

  const meta = user.user_metadata ?? {};
  const providerId = String(meta.provider_id ?? meta.sub ?? "");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin, discord_id")
    .eq("id", user.id)
    .single();

  const isAuthorized =
    Boolean(profile?.is_admin) &&
    (profile?.discord_id === EXCLUSIVE_ADMIN_DISCORD_ID ||
      providerId === EXCLUSIVE_ADMIN_DISCORD_ID);

  if (!isAuthorized) {
    return {
      authorized: false as const,
      error: "Forbidden: Exclusive Discord admin access only.",
    };
  }

  return { authorized: true as const, adminClient: createAdminClient() };
}

export async function POST(request: Request) {
  const authCheck = await verifyExclusiveAdmin();
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: 403 });
  }

  const body = await request.json();
  const { action, payload } = body;
  const db = authCheck.adminClient;

  try {
    if (action === "update_campaign_state") {
      const { data, error } = await db
        .from("campaign_state")
        .update({
          campaign_name: payload.campaign_name,
          current_phase: Number(payload.current_phase),
          final_conflict_active: Boolean(payload.final_conflict_active),
          munitorium_owner: payload.munitorium_owner || null,
          comms_center_owner: payload.comms_center_owner || null,
          launch_tower_owner: payload.launch_tower_owner || null,
          crash_landing_owner: payload.crash_landing_owner || null,
          hellscape_rules: payload.hellscape_rules ?? [],
          agendas: payload.agendas ?? [],
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1)
        .select()
        .single();

      if (error) throw error;
      return NextResponse.json({ campaignState: data });
    }

    if (action === "create_mission") {
      const { data, error } = await db
        .from("missions")
        .insert({
          phase: Number(payload.phase),
          table_type: payload.table_type,
          roll_code: String(payload.roll_code),
          name: String(payload.name),
          layout: String(payload.layout),
          scoring_method: String(payload.scoring_method || "Mission Objectives"),
          briefing: String(payload.briefing || ""),
        })
        .select()
        .single();

      if (error) throw error;
      return NextResponse.json({ mission: data });
    }

    if (action === "update_mission") {
      const { data, error } = await db
        .from("missions")
        .update({
          phase: Number(payload.phase),
          table_type: payload.table_type,
          roll_code: String(payload.roll_code),
          name: String(payload.name),
          layout: String(payload.layout),
          scoring_method: String(payload.scoring_method || "Mission Objectives"),
          briefing: String(payload.briefing || ""),
        })
        .eq("id", payload.id)
        .select()
        .single();

      if (error) throw error;
      return NextResponse.json({ mission: data });
    }

    if (action === "delete_mission") {
      const { error } = await db.from("missions").delete().eq("id", payload.id);
      if (error) throw error;
      return NextResponse.json({ deletedId: payload.id });
    }

    return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database operation failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
