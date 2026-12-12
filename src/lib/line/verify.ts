import crypto from "node:crypto";

export function verifyLineSignature(
  rawBody: string,
  signature: string | null,
  secret = process.env.LINE_CHANNEL_SECRET
): boolean {
  if (!signature || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("base64");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
