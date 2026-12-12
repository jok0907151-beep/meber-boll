import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB, formatThaiDate } from "@/lib/format";

export const instant = false;

export default async function WalletLedgerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const walletId = Number(id);
  const { sb } = await requireStaff();

  const [{ data: wallet }, { data: txs }] = await Promise.all([
    sb.from("wallets").select("id, name, type, balance").eq("id", walletId).single(),
    sb
      .from("transactions")
      .select("id, type, amount, note, status, occurred_at, wallet_id, transfer_wallet_id, categories(name)")
      .or(`wallet_id.eq.${walletId},transfer_wallet_id.eq.${walletId}`)
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100),
  ]);

  if (!wallet) notFound();

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <Link href="/admin/finance" className="text-sm font-bold text-secondary hover:underline">
        ← กลับภาพรวมการเงิน
      </Link>
      <div className="mt-3 mb-6 flex items-center justify-between rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <p className="text-sm text-muted">Statement กระเป๋าเงิน ({wallet.type === "cash" ? "เงินสด" : "ธนาคาร"})</p>
          <h1 className="text-2xl font-bold text-ink">{wallet.name}</h1>
        </div>
        <p className="text-2xl font-bold text-secondary">{formatTHB(wallet.balance)}</p>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">วันที่</th>
              <th>รายการ</th>
              <th>สถานะ</th>
              <th className="pr-4 text-right">เข้า / ออก</th>
            </tr>
          </thead>
          <tbody>
            {!txs?.length && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-muted">ไม่มีรายการเคลื่อนไหว</td>
              </tr>
            )}
            {txs?.map((t) => {
              const isIncoming =
                t.type === "income" || (t.type === "transfer" && t.transfer_wallet_id === walletId);
              const cat = (t.categories as { name?: string } | null)?.name;
              return (
                <tr key={t.id} className={`border-t border-slate-100 ${t.status === "voided" ? "opacity-50 line-through" : ""}`}>
                  <td className="p-3">{formatThaiDate(t.occurred_at)}</td>
                  <td>
                    <p className="font-medium text-ink">{cat ?? (t.type === "transfer" ? "โอนเงินระหว่างกระเป๋า" : "-")}</p>
                    {t.note && <p className="text-xs text-muted">{t.note}</p>}
                  </td>
                  <td>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${t.status === "posted" ? "bg-accent-green text-primary-dark" : "bg-red-100 text-danger"}`}>
                      {t.status === "posted" ? "ปกติ" : "ยกเลิก"}
                    </span>
                  </td>
                  <td className={`pr-4 text-right font-bold ${isIncoming ? "text-primary-dark" : "text-danger"}`}>
                    {isIncoming ? "+" : "-"}{formatTHB(t.amount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
