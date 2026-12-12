import crypto from "node:crypto";

const SLOT_MS = 60_000;

function hmac8(data: string) {
  const secret = process.env.REAUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "klongrian-qr-secret";
  return crypto.createHmac("sha256", secret).update(data).digest("hex").slice(0, 8);
}

export function signMemberQr(memberId: string, nowMs = Date.now()): string {
  const slot = Math.floor(nowMs / SLOT_MS);
  const sig = hmac8(`${memberId}.${slot}`);
  return `KRQR.${memberId}.${slot}.${sig}`;
}

export function verifyMemberQr(
  raw: string,
  dynamicOnly: boolean,
  nowMs = Date.now()
): { valid: boolean; memberId: string | null; isDynamic: boolean } {
  const text = raw.trim();
  if (text.startsWith("KRQR.")) {
    const parts = text.split(".");
    if (parts.length !== 4) return { valid: false, memberId: null, isDynamic: true };
    const [, memberId, slotStr, sig] = parts;
    const slot = Number(slotStr);
    const currentSlot = Math.floor(nowMs / SLOT_MS);
    if (!Number.isFinite(slot) || Math.abs(currentSlot - slot) > 1) {
      return { valid: false, memberId: null, isDynamic: true };
    }
    const expected = hmac8(`${memberId}.${slot}`);
    if (sig !== expected) return { valid: false, memberId: null, isDynamic: true };
    return { valid: true, memberId, isDynamic: true };
  }

  if (dynamicOnly) {
    return { valid: false, memberId: null, isDynamic: false };
  }

  // Fallback สำหรับบัตรแข็งที่พิมพ์ UUID ไว้ล่วงหน้า (เมื่อไม่ได้บังคับ Dynamic Only)
  const uuidOk = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text);
  return { valid: uuidOk, memberId: uuidOk ? text : null, isDynamic: false };
}
