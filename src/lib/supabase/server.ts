import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

function normalizeUrl(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim();
  const mdMatch = trimmed.match(/\[(https?:\/\/[^\]]+)\]/);
  const candidate = mdMatch ? mdMatch[1] : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.origin;
    }
  } catch {
    // fallback
  }
  return "https://wwddzrwtlsqynyebdbbr.supabase.co";
}

export async function createServerSupabase() {
  const cookieStore = await cookies();
  return createServerClient(
    normalizeUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim(),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[]
        ) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component safe ignore
          }
        },
      },
    }
  );
}
