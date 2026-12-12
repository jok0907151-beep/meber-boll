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
  if (age < 20 && availableGroups.includes("ต่ำกว่า 20")) return "ต่ำกว่า 20";
  if (age < 30 && availableGroups.includes("ต่ำกว่า 30")) return "ต่ำกว่า 30";
  if (age > 65 && availableGroups.includes("มากกว่า 65")) return "มากกว่า 65";

  const brackets = [65, 60, 55, 50, 45, 40, 35];
  for (const b of brackets) {
    if (age >= b && availableGroups.includes(String(b))) return String(b);
  }
  if (availableGroups.includes("35") && age >= 30) return "35";
  return availableGroups[0] ?? "";
}
