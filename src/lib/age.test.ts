import { describe, it, expect } from "vitest";
import { calculateAge, suggestAgeGroup } from "./age";

describe("calculateAge & suggestAgeGroup", () => {
  const ref = new Date("2026-12-12T00:00:00Z");
  const groups = ["ต่ำกว่า 20", "ต่ำกว่า 30", "35", "40", "45", "50", "55", "60", "65", "มากกว่า 65"];

  it("calculates exact age considering month and day", () => {
    expect(calculateAge("2015-12-10", ref)).toBe(11);
    expect(calculateAge("2015-12-15", ref)).toBe(10);
    expect(calculateAge(null, ref)).toBeNull();
  });

  it("suggests matching age group from birth age", () => {
    expect(suggestAgeGroup(18, groups)).toBe("ต่ำกว่า 20");
    expect(suggestAgeGroup(26, groups)).toBe("ต่ำกว่า 30");
    expect(suggestAgeGroup(42, groups)).toBe("40");
    expect(suggestAgeGroup(68, groups)).toBe("มากกว่า 65");
  });
});
