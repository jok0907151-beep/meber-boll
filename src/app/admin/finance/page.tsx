import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB, formatThaiDate } from "@/lib/format";
import { TransferDialog } from "@/components/finance/transfer-dialog";

export const instant = false;

type TxRow = {
  id: number;
  type: "income" | "expense" | "transfer";
  amount: number;
  note: string | null;
  status: string;
  occurred_at: string;
  wallets: { name: string } | null;
  categories: { name: string } | null;
};

export default async function FinanceOverviewPage() {
  const { sb } = await requireStaff();
  const [{ data: wallets }, { data: txs }] = await Promise.all([
    sb.from("wallets").select("id, name, type, balance, active").order("id"),
    sb
      .from("transactions")
      .select("id, type, amount, note, status, occurred_at, wallets!transactions_wallet_id_fkey(name), categories(name)")
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(20),
  ]);

  const totalBalance = (wallets ?? []).reduce((sum, w) => sum + Number(w.balance), 0);
  const rows = (txs ?? []) as unknown as TxRow[];

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">การเงิน & กระเป๋าเงิน</h1>
          <p className="text-sm text-muted">ภาพรวมยอดคงเหลือและรายการเดินบัญชีล่าสุด</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/finance/transactions"
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-dark"
          >
            + รายรับ / รายจ่าย
          </Link>
          <TransferDialog wallets={(wallets ?? []).map((w) => ({ id: w.id, name: w.name, balance: Number(w.balance) }))} />
          <Link
            href="/admin/finance/cash-close"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50"
          >
            ปิดยอดเงินสด
          </Link>
          <Link
            href="/admin/finance/payables"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50"
          >
            เจ้าหนี้ชมรม
          </Link>
          <Link
            href="/admin/finance/categories"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50"
          >
            หมวดหมู่
          </Link>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-primary p-5 text-white shadow-sm">
          <p className="text-sm opacity-85">ยอดรวมทุกกระเป๋า</p>
          <p className="mt-1 text-2xl font-bold">{formatTHB(totalBalance)}</p>
        </div>
        {(wallets ?? []).map((w) => (
          <Link
            key={w.id}
            href={`/admin/finance/wallets/${w.id}`}
            className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition hover:border-secondary"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted">{w.name}</p>
              <span className="rounded-full bg-accent-blue px-2.5 py-0.5 text-xs font-bold text-secondary">
                {w.type === "cash" ? "เงินสด" : "ธนาคาร"}
              </span>
            </div>
            <p className="mt-1 text-2xl font-bold text-secondary">{formatTHB(w.balance)}</p>
            <p className="mt-1 text-xs text-muted">ดูรายการเดินบัญชี →</p>
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="font-bold text-ink">รายการเดินบัญชีล่าสุด</h2>
          <Link href="/admin/finance/transactions" className="text-sm font-bold text-secondary hover:underline">
            ดูทั้งหมด & ตัวกรอง →
          </Link>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">วันที่</th>
              <th>ประเภท</th>
              <th>หมวดหมู่ / หมายเหตุ</th>
              <th>กระเป๋า</th>
              <th className="pr-4 text-right">จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-muted">ยังไม่มีรายการเดินบัญชี</td>
              </tr>
            )}
            {rows.map((tx) => (
              <tr key={tx.id} className={`border-t border-slate-100 ${tx.status === "voided" ? "opacity-50 line-through" : ""}`}>
                <td className="p-3">{formatThaiDate(tx.occurred_at)}</td>
                <td>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      tx.type === "income"
                        ? "bg-accent-green text-primary-dark"
                        : tx.type === "expense"
                        ? "bg-red-100 text-danger"
                        : "bg-accent-blue text-secondary"
                    }`}
                  >
                    {tx.type === "income" ? "รายรับ" : tx.type === "expense" ? "รายจ่าย" : "โอนเงิน"}
                  </span>
                </td>
                <td>
                  <p className="font-medium text-ink">{tx.categories?.name ?? "-"}</p>
                  {tx.note && <p className="text-xs text-muted">{tx.note}</p>}
                </td>
                <td>{tx.wallets?.name ?? "-"}</td>
                <td className={`pr-4 text-right font-bold ${tx.type === "income" ? "text-primary-dark" : tx.type === "expense" ? "text-danger" : "text-secondary"}`}>
                  {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                  {formatTHB(tx.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
