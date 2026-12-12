import crypto from "node:crypto";
import { describe, it, expect } from "vitest";
import { verifyLineSignature } from "./verify";

describe("verifyLineSignature", () => {
  const secret = "test-channel-secret";
  const body = JSON.stringify({ events: [{ type: "follow" }] });
  const validSig = crypto.createHmac("sha256", secret).update(body).digest("base64");

  it("returns true for valid HMAC-SHA256 signature", () => {
    expect(verifyLineSignature(body, validSig, secret)).toBe(true);
  });

  it("returns false for tampered body or invalid signature", () => {
    expect(verifyLineSignature(body + " ", validSig, secret)).toBe(false);
    expect(verifyLineSignature(body, "wrong-sig", secret)).toBe(false);
    expect(verifyLineSignature(body, null, secret)).toBe(false);
  });
});
