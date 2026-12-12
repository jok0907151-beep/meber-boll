import { describe, it, expect } from "vitest";
import { encodePublicKeyBytea, decodePublicKeyBytea } from "./webauthn";

describe("WebAuthn public_key bytea encoding", () => {
  it("encodes with \\x prefix and decodes back to exact bytes", () => {
    const raw = Uint8Array.from([0xa5, 0x01, 0x02, 0x7f, 0xff]);
    const encoded = encodePublicKeyBytea(raw);
    expect(encoded).toBe("\\xa501027fff");
    expect(Array.from(decodePublicKeyBytea(encoded))).toEqual(Array.from(raw));
  });
});
