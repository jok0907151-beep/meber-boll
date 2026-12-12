export function formatTHB(amount: number | string) {
  return `฿${Number(amount).toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatThaiDate(date: string | Date) {
  return new Date(date).toLocaleDateString("th-TH", { dateStyle: "medium" });
}

export function toMonthKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
