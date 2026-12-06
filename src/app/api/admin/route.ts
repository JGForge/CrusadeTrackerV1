import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/utils/supabase/server";
import { EXCLUSIVE_ADMIN_DISCORD_ID } from "@/lib/crusadeRules";

async function verifyExclusiveAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin, discord_id")
    .eq("id", user.id)
    .single();

  const matchesAdminId =
    Boolean(EXCLUSIVE_ADMIN_DISCORD_ID) &&
    (profile?.discord_id === EXCLUSIVE_ADMIN_DISCORD_ID ||
      user.user_metadata?.provider_id === EXCLUSIVE_ADMIN_DISCORD_ID ||
      user.user_metadata?.sub === EXCLUSIVE_ADMIN_DISCORD_ID);

  if (!profile?.is_admin && !matchesAdminId) {
    return { ok: false, status: 403, error: "Forbidden: Admin access required" };
  }

  return { ok: true, adminDb: createAdminClient() };
}

export async function GET() {
  const auth = await verifyExclusiveAdmin();
  if (!auth.ok || !auth.adminDb) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [{ data: missions }, { data: entries }, { data: hellscape }] = await Promise.all([
    auth.adminDb.from("missions").select("*").order("table_name").order("mission_number"),
    auth.adminDb.from("faction_crusade_entries").select("*").order("faction").order("entry_type"),
    auth.adminDb.from("hellscape_rules").select("*").order("phase_min"),
  ]);

  return NextResponse.json({
    missions: missions || [],
    entries: entries || [],
    hellscape: hellscape || [],
  });
}

export async function POST(request: Request) {
  const auth = await verifyExclusiveAdmin();
  if (!auth.ok || !auth.adminDb) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const table = body?.table;
  const payload = body?.payload;

  if (!table || !payload) {
    return NextResponse.json({ error: "Missing table or payload" }, { status: 400 });
  }

  const { data, error } = await auth.adminDb.from(table).insert(payload).select().single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}

export async function DELETE(request: Request) {
  const auth = await verifyExclusiveAdmin();
  if (!auth.ok || !auth.adminDb) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const table = searchParams.get("table");
  const id = searchParams.get("id");

  if (!table || !id) {
    return NextResponse.json({ error: "Missing table or id" }, { status: 400 });
  }

  const { error } = await auth.adminDb.from(table).delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true });
}
