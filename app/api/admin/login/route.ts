import { NextResponse } from "next/server";
import { verifyPassword, createSession } from "@/lib/auth";

export const runtime = "nodejs";

// Best-effort brute-force lockout, keyed by client IP. Held in memory: it is
// not shared across serverless instances, but combined with slow bcrypt hashing
// and a strong password it stops scripted guessing. Entries auto-expire.
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000; // 15 minutes
const attempts = new Map<string, { count: number; until: number }>();

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  const now = Date.now();
  const rec = attempts.get(ip);

  // Currently locked out?
  if (rec && rec.until > now) {
    const mins = Math.ceil((rec.until - now) / 60000);
    return NextResponse.json(
      { error: `Премногу обиди. Пробај повторно за ${mins} мин.`, lockedFor: mins },
      { status: 429 }
    );
  }

  let password = "";
  try {
    const body = await req.json();
    password = typeof body?.password === "string" ? body.password : "";
  } catch {
    /* ignore */
  }

  // Slow the response slightly so attempts can't be fired off rapidly.
  await new Promise((r) => setTimeout(r, 350));

  const ok = await verifyPassword(password);
  if (!ok) {
    const count = (rec && rec.until > now ? rec.count : rec?.count ?? 0) + 1;
    if (count >= MAX_ATTEMPTS) {
      attempts.set(ip, { count, until: now + LOCK_MS });
      return NextResponse.json(
        { error: "Премногу погрешни обиди. Заклучено за 15 мин.", lockedFor: 15 },
        { status: 429 }
      );
    }
    attempts.set(ip, { count, until: 0 });
    return NextResponse.json(
      { error: "Погрешна лозинка.", remaining: MAX_ATTEMPTS - count },
      { status: 401 }
    );
  }

  // Success — clear the counter and issue the session.
  attempts.delete(ip);
  await createSession();
  return NextResponse.json({ ok: true });
}
