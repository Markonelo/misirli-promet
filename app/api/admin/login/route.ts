import { NextResponse } from "next/server";
import { verifyPassword, createSession } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { checkLocked, recordFailure, clearAttempts } from "@/lib/login-rate-limit";

export const runtime = "nodejs";

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Неважечко барање." }, { status: 403 });
  }

  const ip = clientIp(req);

  // Currently locked out?
  const lock = await checkLocked(ip);
  if (lock.locked) {
    return NextResponse.json(
      { error: `Премногу обиди. Пробај повторно за ${lock.minutes} мин.`, lockedFor: lock.minutes },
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
    const res = await recordFailure(ip);
    if (res.locked) {
      return NextResponse.json(
        { error: "Премногу погрешни обиди. Заклучено за 15 мин.", lockedFor: res.minutes },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { error: "Погрешна лозинка.", remaining: res.remaining },
      { status: 401 }
    );
  }

  // Success — clear the counter and issue the session.
  await clearAttempts(ip);
  await createSession();
  return NextResponse.json({ ok: true });
}
