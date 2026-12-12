import { describe, it, expect } from "vitest";
import { calculateAge, suggestAgeGroup } from "./age";

describe("calculateAge & suggestAgeGroup", () => {
  const ref = new Date("2026-12-12T00:00:00Z");
  const groups = ["U8", "U10", "U12", "U14", "U16", "U18", "Open", "Veteran"];

  it("calculates exact age considering month and day", () => {
    expect(calculateAge("2015-12-10", ref)).toBe(11);
    expect(calculateAge("2015-12-15", ref)).toBe(10);
    expect(calculateAge(null, ref)).toBeNull();
  });

  it("suggests matching age group from birth age", () => {
    expect(suggestAgeGroup(9, groups)).toBe("U10");
    expect(suggestAgeGroup(11, groups)).toBe("U12");
    expect(suggestAgeGroup(24, groups)).toBe("Open");
    expect(suggestAgeGroup(38, groups)).toBe("Veteran");
  });
});
