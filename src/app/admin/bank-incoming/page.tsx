import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB } from "@/lib/format";
import { dismissBankIncoming, matchBankIncoming } from "./actions";

export const instant = false;

export default async function BankIncomingPage() {
  const { sb } = await requireStaff();
  const [{ data: incoming }, { data: openInvoices }] = await Promise.all([
    sb
      .from("bank_incoming")
      .select("id, raw_text, amount, bank_code, sender_name, parse_status, transferred_at, created_at")
      .in("parse_status", ["unmatched", "ambiguous", "pending"])
      .order("id", { ascending: false })
      .limit(50),
    sb
      .from("invoices")
      .select("id, unique_amount, status, profiles(full_name)")
      .in("status", ["unpaid", "overdue"])
      .order("id", { ascending: false }),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <h1 className="mb-1 text-2xl font-bold">ยอดเงินเข้า (v2 Auto-Match Fallback)</h1>
      <p className="mb-5 text-sm text-muted">รายการเงินเข้าจาก LINE ที่ระบบจับคู่ไม่ได้อัตโนมัติ หรือพบยอดซ้ำกันหลายบิล</p>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">เวลา</th>
              <th>ธนาคาร</th>
              <th>ยอดเงิน</th>
              <th>ข้อความดิบ</th>
              <th>สถานะ</th>
              <th className="pr-4 text-right">จับคู่กับบิล / ละทิ้ง</th>
            </tr>
          </thead>
          <tbody>
            {!incoming?.length && (
              <tr><td colSpan={6} className="p-6 text-center text-muted">ไม่มีรายการค้างตรวจสอบ 🎉</td></tr>
            )}
            {incoming?.map((b) => (
              <tr key={b.id} className="border-t border-slate-100">
                <td className="p-3 text-xs">{new Date(b.created_at).toLocaleString("th-TH")}</td>
                <td className="font-bold">{b.bank_code ?? "-"}</td>
                <td className="font-bold text-secondary">{b.amount ? formatTHB(b.amount) : "-"}</td>
                <td className="max-w-xs truncate text-xs text-muted" title={b.raw_text ?? ""}>{b.raw_text}</td>
                <td>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    {b.parse_status}
                  </span>
                </td>
                <td className="pr-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <form action={matchBankIncoming} className="inline-flex items-center gap-1">
                      <input type="hidden" name="bankInId" value={b.id} />
                      <select name="invoiceId" required className="rounded-lg border border-slate-200 px-2 py-1 text-xs">
                        <option value="">-- เลือกบิล --</option>
                        {openInvoices?.map((inv) => {
                          const name = (inv.profiles as { full_name?: string } | null)?.full_name ?? "";
                          return (
                            <option key={inv.id} value={inv.id}>
                              #{inv.id} · ฿{Number(inv.unique_amount).toFixed(2)} ({name})
                            </option>
                          );
                        })}
                      </select>
                      <button className="rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-white">จับคู่</button>
                    </form>
                    <form action={dismissBankIncoming} className="inline">
                      <input type="hidden" name="bankInId" value={b.id} />
                      <button className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-muted hover:text-ink">
                        ละทิ้ง
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
