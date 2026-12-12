import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB, formatThaiDate } from "@/lib/format";
import { createPayable, markPayablePaid, voidPayable } from "./actions";

export const instant = false;

export default async function PayablesPage() {
  const { sb } = await requireStaff();
  const [{ data: payables }, { data: categories }, { data: wallets }] = await Promise.all([
    sb.from("payables").select("id, vendor_name, amount, due_date, status, note, categories(name)").order("status").order("due_date"),
    sb.from("categories").select("id, name").eq("type", "expense").eq("active", true).order("id"),
    sb.from("wallets").select("id, name").eq("active", true).order("id"),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <Link href="/admin/finance" className="text-sm font-bold text-secondary hover:underline">
        ← กลับภาพรวมการเงิน
      </Link>
      <h1 className="mt-2 mb-4 text-2xl font-bold">เจ้าหนี้ / รายจ่ายค้างจ่ายของชมรม</h1>

      <form action={createPayable} className="mb-6 grid grid-cols-1 gap-2 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-5">
        <input name="vendorName" required placeholder="เจ้าหนี้ เช่น ค่าเช่าสนาม" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" />
        <select name="categoryId" required className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
          {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input name="amount" type="number" step="0.01" min="0.01" required placeholder="จำนวนเงิน" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" />
        <input name="dueDate" type="date" required className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" />
        <button className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-dark">
          + เพิ่มค้างจ่าย
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">เจ้าหนี้</th>
              <th>หมวดหมู่</th>
              <th>ครบกำหนด</th>
              <th>ยอดเงิน</th>
              <th>สถานะ</th>
              <th className="pr-4 text-right">ชำระ / จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {!payables?.length && (
              <tr><td colSpan={6} className="p-6 text-center text-muted">ไม่มีรายการค้างจ่าย</td></tr>
            )}
            {payables?.map((p) => {
              const cat = (p.categories as { name?: string } | null)?.name;
              return (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{p.vendor_name}</td>
                  <td>{cat ?? "-"}</td>
                  <td>{formatThaiDate(p.due_date)}</td>
                  <td className="font-bold text-danger">{formatTHB(p.amount)}</td>
                  <td>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      p.status === "paid" ? "bg-accent-green text-primary-dark" : p.status === "void" ? "bg-slate-100 text-muted" : "bg-amber-100 text-amber-800"
                    }`}>
                      {p.status === "paid" ? "จ่ายแล้ว" : p.status === "void" ? "ยกเลิก" : "รอจ่าย"}
                    </span>
                  </td>
                  <td className="pr-4 text-right">
                    {p.status === "unpaid" && (
                      <div className="inline-flex items-center gap-2">
                        <form action={markPayablePaid} className="inline-flex items-center gap-1">
                          <input type="hidden" name="payableId" value={p.id} />
                          <select name="walletId" className="rounded-lg border border-slate-200 px-2 py-1 text-xs">
                            {wallets?.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                          </select>
                          <button className="rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-white">จ่ายแล้ว</button>
                        </form>
                        <form action={voidPayable} className="inline">
                          <input type="hidden" name="id" value={p.id} />
                          <button className="rounded-lg bg-red-50 px-2 py-1 text-xs font-bold text-danger">ยกเลิก</button>
                        </form>
                      </div>
                    )}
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
