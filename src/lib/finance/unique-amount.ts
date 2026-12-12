export function generateUniqueAmount(baseAmount: number, usedAmounts: Set<number>): number {
  const baseInt = Math.round(baseAmount);
  for (let offset = 0; offset < 50; offset++) {
    const whole = baseInt + offset;
    const candidates: number[] = [];
    for (let satang = 1; satang <= 99; satang++) {
      const candidate = Number((whole + satang / 100).toFixed(2));
      if (!usedAmounts.has(candidate)) {
        candidates.push(candidate);
      }
    }
    if (candidates.length > 0) {
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      usedAmounts.add(picked);
      return picked;
    }
  }
  throw new Error("No available unique amount");
}
