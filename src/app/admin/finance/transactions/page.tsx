import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB, formatThaiDate } from "@/lib/format";
import { TransactionFormDialog } from "@/components/finance/transaction-form-dialog";
import { VoidTransactionDialog } from "@/components/finance/void-transaction-dialog";

export const instant = false;

type Search = { type?: string; wallet?: string; status?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { sb } = await requireStaff();

  let query = sb
    .from("transactions")
    .select("id, type, amount, note, receipt_url, status, void_reason, occurred_at, wallets!transactions_wallet_id_fkey(name), categories(name)")
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);

  if (sp.type && ["income", "expense", "transfer"].includes(sp.type)) query = query.eq("type", sp.type);
  if (sp.wallet) query = query.eq("wallet_id", Number(sp.wallet));
  if (sp.status && ["posted", "voided"].includes(sp.status)) query = query.eq("status", sp.status);

  const [{ data: txs }, { data: wallets }, { data: categories }] = await Promise.all([
    query,
    sb.from("wallets").select("id, name").eq("active", true).order("id"),
    sb.from("categories").select("id, name, type").eq("active", true).order("id"),
  ]);

  const rows = await Promise.all(
    (txs ?? []).map(async (t) => ({
      ...t,
      signedReceipt: t.receipt_url
        ? (await sb.storage.from("receipts").createSignedUrl(t.receipt_url, 600)).data?.signedUrl ?? null
        : null,
    }))
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <Link href="/admin/finance" className="text-sm font-bold text-secondary hover:underline">
        ← กลับภาพรวมการเงิน
      </Link>
      <div className="mt-2 mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">รายการเดินบัญชีทั้งหมด</h1>
        <TransactionFormDialog wallets={wallets ?? []} categories={categories ?? []} />
      </div>

      <form className="mb-4 flex flex-wrap gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <select name="type" defaultValue={sp.type ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกประเภท</option>
          <option value="income">รายรับ</option>
          <option value="expense">รายจ่าย</option>
          <option value="transfer">โอนเงิน</option>
        </select>
        <select name="wallet" defaultValue={sp.wallet ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกกระเป๋า</option>
          {wallets?.map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกสถานะ</option>
          <option value="posted">ปกติ</option>
          <option value="voided">ยกเลิก (Void)</option>
        </select>
        <button className="min-h-10 rounded-xl bg-secondary px-4 text-sm font-bold text-white">กรอง</button>
      </form>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">วันที่</th>
              <th>ประเภท</th>
              <th>หมวดหมู่ / หมายเหตุ</th>
              <th>กระเป๋า</th>
              <th>ใบเสร็จ</th>
              <th className="text-right">จำนวน</th>
              <th className="pr-4 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted">ไม่พบรายการตามเงื่อนไข</td>
              </tr>
            )}
            {rows.map((r) => {
              const cat = (r.categories as { name?: string } | null)?.name;
              const wal = (r.wallets as { name?: string } | null)?.name;
              return (
                <tr key={r.id} className={`border-t border-slate-100 ${r.status === "voided" ? "bg-slate-50 opacity-60" : ""}`}>
                  <td className="p-3">{formatThaiDate(r.occurred_at)}</td>
                  <td>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      r.type === "income" ? "bg-accent-green text-primary-dark" : r.type === "expense" ? "bg-red-100 text-danger" : "bg-accent-blue text-secondary"
                    }`}>
                      {r.type === "income" ? "รายรับ" : r.type === "expense" ? "รายจ่าย" : "โอนเงิน"}
                    </span>
                  </td>
                  <td>
                    <p className={`font-medium ${r.status === "voided" ? "line-through" : ""}`}>{cat ?? "-"}</p>
                    {r.note && <p className="text-xs text-muted">{r.note}</p>}
                    {r.void_reason && <p className="text-xs text-danger">เหตุผล Void: {r.void_reason}</p>}
                  </td>
                  <td>{wal ?? "-"}</td>
                  <td>
                    {r.signedReceipt ? (
                      <a href={r.signedReceipt} target="_blank" rel="noreferrer" className="text-xs font-bold text-secondary underline">
                        ดูใบเสร็จ
                      </a>
                    ) : "-"}
                  </td>
                  <td className={`text-right font-bold ${r.status === "voided" ? "line-through" : ""}`}>
                    {formatTHB(r.amount)}
                  </td>
                  <td className="pr-4 text-right">
                    {r.status === "posted" ? <VoidTransactionDialog txId={r.id} /> : <span className="text-xs text-danger">Voided</span>}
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
