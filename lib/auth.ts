import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

const COOKIE = "mp_admin";
const SECRET = new TextEncoder().encode(
  process.env.SESSION_SECRET || "insecure-dev-secret-change-me"
);
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

// Bump this to instantly invalidate EVERY existing login (e.g. if the password
// leaks) — old cookies carry the old version and stop being accepted. Changing
// it + redeploying logs everyone out. (Rotating SESSION_SECRET does the same.)
const TOKEN_VERSION = 1;

// The bcrypt hash is stored base64-encoded (ADMIN_PASSWORD_HASH_B64) because a
// raw bcrypt hash contains "$" signs, which Next's .env loader would try to
// expand as variables and mangle. Base64 has no "$", so it loads identically
// in local dev and on Vercel. A raw ADMIN_PASSWORD_HASH is still accepted as a
// fallback (fine on hosts that don't expand env vars).
function loadPasswordHash(): string {
  const b64 = process.env.ADMIN_PASSWORD_HASH_B64;
  if (b64) {
    try {
      return Buffer.from(b64, "base64").toString("utf8");
    } catch {
      /* fall through */
    }
  }
  return process.env.ADMIN_PASSWORD_HASH || "";
}
const PASSWORD_HASH = loadPasswordHash();

/** Verify a plaintext password against the stored bcrypt hash. */
export async function verifyPassword(pw: string): Promise<boolean> {
  if (!PASSWORD_HASH) return false;
  try {
    return await bcrypt.compare(pw, PASSWORD_HASH);
  } catch {
    return false;
  }
}

/** Issue a signed session cookie. */
export async function createSession(): Promise<void> {
  const token = await new SignJWT({ admin: true, v: TOKEN_VERSION })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SECRET);
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

/** True if the current request carries a valid admin session. */
export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload.admin === true && payload.v === TOKEN_VERSION;
  } catch {
    return false;
  }
}
