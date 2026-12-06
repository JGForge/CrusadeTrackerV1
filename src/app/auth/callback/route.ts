import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const discordId =
        data.user.user_metadata?.provider_id ||
        data.user.user_metadata?.sub ||
        null;
      const username =
        data.user.user_metadata?.full_name ||
        data.user.user_metadata?.name ||
        data.user.email;
      const avatar = data.user.user_metadata?.avatar_url || null;
      const isAdmin =
        Boolean(process.env.ADMIN_DISCORD_ID) &&
        discordId === process.env.ADMIN_DISCORD_ID;

      await supabase.from("profiles").upsert({
        id: data.user.id,
        discord_id: discordId,
        discord_username: username,
        avatar_url: avatar,
        ...(isAdmin ? { is_admin: true } : {}),
      });
    }
  }

  return NextResponse.redirect(`${origin}/`);
}
