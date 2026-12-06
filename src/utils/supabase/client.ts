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
    // Fallback below
  }
  return "https://wwddzrwtlsqynyebdbbr.supabase.co";
}

export function createClient() {
  const url = normalizeUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  return createBrowserClient(url, anonKey);
}
