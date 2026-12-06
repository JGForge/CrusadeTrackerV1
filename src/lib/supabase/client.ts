import { createBrowserClient } from "@supabase/ssr";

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

export function createClient() {
  return createBrowserClient(
    normalizeUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim()
  );
}
