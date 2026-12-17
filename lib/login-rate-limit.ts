import "server-only";
import { supabaseAdmin } from "./supabase/admin";

// Brute-force lockout for the admin login. Backed by a shared Supabase table
// (`login_attempts`) so it holds across Vercel's serverless instances; if that
// table isn't reachable it falls back to a per-instance in-memory counter so
// login still works. The lockout is defense-in-depth — the password is the
// real protection — so any DB error fails open on the *check*, never blocking
// a legitimate sign-in.
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000; // 15 minutes

const mem = new Map<string, { count: number; until: number }>();

export type LockState = { locked: boolean; minutes: number };

export async function checkLocked(ip: string): Promise<LockState> {
  const now = Date.now();
  if (supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from("login_attempts")
        .select("locked_until")
        .eq("ip", ip)
        .maybeSingle();
      const until = data?.locked_until ? new Date(data.locked_until).getTime() : 0;
      if (until > now) return { locked: true, minutes: Math.ceil((until - now) / 60000) };
      return { locked: false, minutes: 0 };
    } catch {
      /* fall through to memory */
    }
  }
  const rec = mem.get(ip);
  if (rec && rec.until > now) return { locked: true, minutes: Math.ceil((rec.until - now) / 60000) };
  return { locked: false, minutes: 0 };
}

export async function recordFailure(
  ip: string
): Promise<{ locked: boolean; remaining: number; minutes: number }> {
  const now = Date.now();
  if (supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from("login_attempts")
        .select("count, locked_until")
        .eq("ip", ip)
        .maybeSingle();
      const expired = data?.locked_until ? new Date(data.locked_until).getTime() <= now : true;
      const count = (expired ? 0 : data?.count ?? 0) + 1;
      const locked = count >= MAX_ATTEMPTS;
      await supabaseAdmin.from("login_attempts").upsert({
        ip,
        count,
        locked_until: locked ? new Date(now + LOCK_MS).toISOString() : null,
        updated_at: new Date().toISOString(),
      });
      return { locked, remaining: Math.max(0, MAX_ATTEMPTS - count), minutes: locked ? 15 : 0 };
    } catch {
      /* fall through to memory */
    }
  }
  const rec = mem.get(ip);
  const base = rec && rec.until > now ? rec.count : rec?.count ?? 0;
  const count = base + 1;
  const locked = count >= MAX_ATTEMPTS;
  mem.set(ip, { count, until: locked ? now + LOCK_MS : 0 });
  return { locked, remaining: Math.max(0, MAX_ATTEMPTS - count), minutes: locked ? 15 : 0 };
}

export async function clearAttempts(ip: string): Promise<void> {
  if (supabaseAdmin) {
    try {
      await supabaseAdmin.from("login_attempts").delete().eq("ip", ip);
      return;
    } catch {
      /* fall through */
    }
  }
  mem.delete(ip);
}
