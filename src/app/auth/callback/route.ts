import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { EXCLUSIVE_ADMIN_DISCORD_ID } from "@/lib/crusadeRules";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const meta = data.user.user_metadata ?? {};
      const providerId = String(meta.provider_id ?? meta.sub ?? "");
      const displayName = String(
        meta.global_name ?? meta.full_name ?? meta.name ?? "Crusader"
      );
      const username = String(
        meta.full_name ?? meta.user_name ?? meta.preferred_username ?? "crusader"
      );
      const avatarUrl = typeof meta.avatar_url === "string" ? meta.avatar_url : null;
      const isAdmin = providerId === EXCLUSIVE_ADMIN_DISCORD_ID;

      await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          discord_id: providerId || null,
          display_name: displayName,
          username,
          avatar_url: avatarUrl,
          is_admin: isAdmin,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}
