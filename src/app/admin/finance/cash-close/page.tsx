import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB, formatThaiDate } from "@/lib/format";
import { CashCloseForm } from "@/components/finance/cash-close-form";

export const instant = false;

export default async function CashClosePage() {
  const { sb } = await requireStaff();
  const [{ data: cashWallets }, { data: history }] = await Promise.all([
    sb.from("wallets").select("id, name, balance").eq("type", "cash").eq("active", true).order("id"),
    sb
      .from("cash_closes")
      .select("id, close_date, expected_balance, actual_cash, diff, note, wallets(name)")
      .order("close_date", { ascending: false })
      .limit(30),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <Link href="/admin/finance" className="text-sm font-bold text-secondary hover:underline">
        ← กลับภาพรวมการเงิน
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-bold">ปิดยอดเงินสดประจำวัน</h1>

      <CashCloseForm
        wallets={(cashWallets ?? []).map((w) => ({ id: w.id, name: w.name, balance: Number(w.balance) }))}
      />

      <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-3 font-bold">ประวัติการปิดยอดย้อนหลัง</div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">วันที่</th>
              <th>กระเป๋า</th>
              <th className="text-right">ยอดระบบ</th>
              <th className="text-right">นับได้จริง</th>
              <th className="text-right">ส่วนต่าง</th>
              <th className="pl-4">หมายเหตุ</th>
            </tr>
          </thead>
          <tbody>
            {!history?.length && (
              <tr><td colSpan={6} className="p-6 text-center text-muted">ยังไม่มีประวัติการปิดยอด</td></tr>
            )}
            {history?.map((h) => {
              const wal = (h.wallets as { name?: string } | null)?.name;
              const diff = Number(h.diff);
              return (
                <tr key={h.id} className="border-t border-slate-100">
                  <td className="p-3">{formatThaiDate(h.close_date)}</td>
                  <td>{wal ?? "-"}</td>
                  <td className="text-right">{formatTHB(h.expected_balance)}</td>
                  <td className="text-right font-bold">{formatTHB(h.actual_cash)}</td>
                  <td className={`text-right font-bold ${diff === 0 ? "text-primary-dark" : "text-danger"}`}>
                    {diff > 0 ? "+" : ""}{formatTHB(diff)}
                  </td>
                  <td className="pl-4 text-muted">{h.note ?? "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
