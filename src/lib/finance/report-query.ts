import type { SupabaseClient } from "@supabase/supabase-js";

export type CategorySummary = {
  category: string;
  type: "income" | "expense";
  total: number;
};

export type MonthlyTrendPoint = {
  month: string;
  income: number;
  expense: number;
};

export type ReportTransaction = {
  id: number;
  occurred_at: string;
  type: "income" | "expense";
  amount: number;
  note: string | null;
  category: string;
  wallet: string;
};

export type OverdueInvoiceRow = {
  id: number;
  memberName: string;
  packageName: string;
  uniqueAmount: number;
  dueDate: string | null;
  status: string;
};

function monthBounds(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { start, nextMonth };
}

function sixMonthsAgoStart(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 6, 1));
  return d.toISOString().slice(0, 10);
}

export async function getMonthlyFinanceReport(sb: SupabaseClient, monthKey: string) {
  const { start, nextMonth } = monthBounds(monthKey);
  const trendStart = sixMonthsAgoStart(monthKey);

  const [{ data: monthTxs }, { data: trendTxs }, { data: openInvoices }] = await Promise.all([
    sb
      .from("transactions")
      .select("id, occurred_at, type, amount, note, categories(name), wallets!transactions_wallet_id_fkey(name)")
      .eq("status", "posted")
      .in("type", ["income", "expense"])
      .gte("occurred_at", start)
      .lt("occurred_at", nextMonth)
      .order("occurred_at", { ascending: true }),
    sb
      .from("transactions")
      .select("occurred_at, type, amount")
      .eq("status", "posted")
      .in("type", ["income", "expense"])
      .gte("occurred_at", trendStart)
      .lt("occurred_at", nextMonth),
    sb
      .from("invoices")
      .select("id, unique_amount, due_date, status, profiles(full_name), packages(name)")
      .in("status", ["unpaid", "overdue"])
      .order("due_date", { ascending: true }),
  ]);

  const transactions: ReportTransaction[] = (monthTxs ?? []).map((t) => ({
    id: t.id,
    occurred_at: t.occurred_at,
    type: t.type as "income" | "expense",
    amount: Number(t.amount),
    note: t.note,
    category: (t.categories as { name?: string } | null)?.name ?? "ไม่ระบุหมวดหมู่",
    wallet: (t.wallets as { name?: string } | null)?.name ?? "-",
  }));

  let totalIncome = 0;
  let totalExpense = 0;
  const catMap = new Map<string, CategorySummary>();

  for (const tx of transactions) {
    if (tx.type === "income") totalIncome += tx.amount;
    else totalExpense += tx.amount;
    const key = `${tx.type}:${tx.category}`;
    const existing = catMap.get(key) ?? { category: tx.category, type: tx.type, total: 0 };
    existing.total += tx.amount;
    catMap.set(key, existing);
  }

  const trendMap = new Map<string, MonthlyTrendPoint>();
  const [y, m] = monthKey.split("-").map(Number);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const key = d.toISOString().slice(0, 7);
    trendMap.set(key, { month: key, income: 0, expense: 0 });
  }
  for (const t of trendTxs ?? []) {
    const key = String(t.occurred_at).slice(0, 7);
    const point = trendMap.get(key);
    if (!point) continue;
    if (t.type === "income") point.income += Number(t.amount);
    else point.expense += Number(t.amount);
  }

  const overdueList: OverdueInvoiceRow[] = (openInvoices ?? []).map((inv) => ({
    id: inv.id,
    memberName: (inv.profiles as { full_name?: string } | null)?.full_name ?? "ไม่ระบุชื่อ",
    packageName: (inv.packages as { name?: string } | null)?.name ?? "-",
    uniqueAmount: Number(inv.unique_amount),
    dueDate: inv.due_date,
    status: inv.status,
  }));

  const totalOutstanding = overdueList.reduce((s, r) => s + r.uniqueAmount, 0);

  return {
    monthKey,
    totalIncome,
    totalExpense,
    netProfit: totalIncome - totalExpense,
    totalOutstanding,
    categories: [...catMap.values()].sort((a, b) => b.total - a.total),
    trend: [...trendMap.values()],
    transactions,
    overdueList,
  };
}
