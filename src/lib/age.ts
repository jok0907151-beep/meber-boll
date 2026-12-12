export function calculateAge(birthDate: string | null | undefined, refDate = new Date()): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;

  let age = refDate.getFullYear() - dob.getFullYear();
  const m = refDate.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && refDate.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function suggestAgeGroup(age: number | null, availableGroups: string[]): string {
  if (age === null) return "";
  const uGroups = availableGroups
    .map((g) => ({ raw: g, num: /^U(\d+)$/i.exec(g)?.[1] ? Number(/^U(\d+)$/i.exec(g)![1]) : null }))
    .filter((x) => x.num !== null)
    .sort((a, b) => a.num! - b.num!);

  for (const g of uGroups) {
    if (age < g.num!) return g.raw;
  }
  if (age >= 35 && availableGroups.includes("Veteran")) return "Veteran";
  if (availableGroups.includes("Open")) return "Open";
  return availableGroups[availableGroups.length - 1] ?? "";
}
