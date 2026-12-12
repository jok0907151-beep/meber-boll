import { describe, it, expect } from "vitest";
import { calculateMatchScore } from "./matching";

describe("calculateMatchScore", () => {
  it("returns 100 when amount matches, within 7 days, and has slip_ref", () => {
    expect(
      calculateMatchScore({
        amount: 500.17,
        created_at: "2026-12-10T10:00:00Z",
        slip_ref: "REF123",
        invoices: { unique_amount: 500.17, created_at: "2026-12-08T10:00:00Z" },
      })
    ).toBe(100);
  });

  it("returns 20 when amount differs and no slip_ref, within 7 days", () => {
    expect(
      calculateMatchScore({
        amount: 500,
        created_at: "2026-12-10T10:00:00Z",
        slip_ref: null,
        invoices: { unique_amount: 500.17, created_at: "2026-12-09T10:00:00Z" },
      })
    ).toBe(20);
  });

  it("excludes time bonus when beyond 7 days", () => {
    expect(
      calculateMatchScore({
        amount: 500.17,
        created_at: "2026-12-20T10:00:01Z",
        slip_ref: "REF123",
        invoices: { unique_amount: 500.17, created_at: "2026-12-10T10:00:00Z" },
      })
    ).toBe(80);
  });
});
