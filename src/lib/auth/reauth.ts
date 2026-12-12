import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "klongrian_reauth";
const TTL_MS = 5 * 60 * 1000;

function sign(payload: string) {
  const secret = process.env.REAUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "dev-reauth-secret";
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

export async function setReauthCookie(userId: string) {
  const exp = Date.now() + TTL_MS;
  const payload = `${userId}.${exp}`;
  const token = `${payload}.${sign(payload)}`;
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 300,
    path: "/",
  });
}

export async function verifyReauthCookie(userId: string): Promise<boolean> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [uid, expStr, sig] = parts;
  if (uid !== userId) return false;
  if (Number(expStr) < Date.now()) return false;
  const expected = sign(`${uid}.${expStr}`);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
