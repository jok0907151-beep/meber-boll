import { describe, it, expect } from "vitest";
import { signMemberQr, verifyMemberQr } from "./qr-token";

describe("Dynamic QR token", () => {
  const uid = "11111111-1111-1111-1111-111111111111";

  it("verifies valid dynamic QR within 60s grace window", () => {
    const t0 = 1_700_000_000_000;
    const token = signMemberQr(uid, t0);
    expect(verifyMemberQr(token, true, t0 + 30_000)).toEqual({
      valid: true,
      memberId: uid,
      isDynamic: true,
    });
  });

  it("rejects expired or tampered dynamic QR", () => {
    const t0 = 1_700_000_000_000;
    const token = signMemberQr(uid, t0);
    expect(verifyMemberQr(token, true, t0 + 180_000).valid).toBe(false);
    expect(verifyMemberQr(token + "x", true, t0).valid).toBe(false);
  });

  it("rejects static UUID when dynamicOnly=true, allows when false", () => {
    expect(verifyMemberQr(uid, true).valid).toBe(false);
    expect(verifyMemberQr(uid, false)).toEqual({
      valid: true,
      memberId: uid,
      isDynamic: false,
    });
  });
});
