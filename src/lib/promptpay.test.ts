import { describe, it, expect } from "vitest";
import { promptpayPayload } from "./promptpay";

describe("promptpayPayload", () => {
  it("formats 10-digit mobile number with 0066 prefix and 2-decimal amount", () => {
    const payload = promptpayPayload("0812345678", 500.17);
    expect(payload).toContain("01130066812345678");
    expect(payload).toContain("5406500.17");
    expect(payload).toMatch(/6304[0-9A-F]{4}$/);
  });

  it("formats 13-digit national ID under sub-tag 02", () => {
    const payload = promptpayPayload("1234567890123", 300);
    expect(payload).toContain("02131234567890123");
    expect(payload).toContain("5406300.00");
  });

  it("keeps trailing zeros on .50 amounts", () => {
    const payload = promptpayPayload("081-234-5678", 50.5);
    expect(payload).toContain("540550.50");
  });
});
