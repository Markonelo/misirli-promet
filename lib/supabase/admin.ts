import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only Supabase client using the SECRET key. This bypasses Row Level
// Security, so it must NEVER be imported into a client component.
//
// If the env vars are missing (e.g. not yet set on a deploy target), we export
// `null` instead of throwing — callers fall back gracefully so the site never
// crashes on missing configuration.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

export const supabaseConfigured = Boolean(url && secret);

export const supabaseAdmin: SupabaseClient | null = supabaseConfigured
  ? createClient(url!, secret!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

export const MOTO_BUCKET = "moto";
