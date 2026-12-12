import { describe, it, expect } from "vitest";
import { generateUniqueAmount } from "./unique-amount";

describe("generateUniqueAmount", () => {
  it("picks a satang amount between .01 and .99 that is not in usedAmounts", () => {
    const used = new Set<number>([300.01, 300.02]);
    const val = generateUniqueAmount(300, used);
    expect(val).toBeGreaterThan(300);
    expect(val).toBeLessThan(301);
    expect(val).not.toBe(300.01);
    expect(val).not.toBe(300.02);
    expect(used.has(val)).toBe(true);
  });

  it("rolls over to base+1 when all 99 satang slots are taken", () => {
    const used = new Set<number>();
    for (let s = 1; s <= 99; s++) used.add(Number((300 + s / 100).toFixed(2)));
    const val = generateUniqueAmount(300, used);
    expect(val).toBeGreaterThan(301);
    expect(val).toBeLessThan(302);
  });
});
