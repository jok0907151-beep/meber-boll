import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB, formatThaiDate } from "@/lib/format";
import { createManualInvoice, runMarkOverdue, voidInvoice } from "./actions";

export const instant = false;

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "open" } = await searchParams;
  const { sb } = await requireStaff();

  let q = sb
    .from("invoices")
    .select("id, amount, unique_amount, due_date, status, billing_month, created_at, profiles(full_name), packages(name)")
    .order("id", { ascending: false })
    .limit(100);

  if (tab === "open") q = q.in("status", ["unpaid", "overdue"]);
  else if (tab === "overdue") q = q.eq("status", "overdue");
  else if (tab === "paid") q = q.eq("status", "paid");

  const [{ data: invoices }, { data: members }, { data: packages }] = await Promise.all([
    q,
    sb.from("profiles").select("id, full_name").order("full_name"),
    sb.from("packages").select("id, name, price").eq("active", true).order("id"),
  ]);

  const tabLink = (key: string, label: string) => (
    <Link
      href={`/admin/finance/invoices?tab=${key}`}
      className={`rounded-xl px-4 py-2 text-sm font-bold ${
        tab === key ? "bg-secondary text-white" : "bg-white text-muted hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">บิล & ค้างชำระ</h1>
          <p className="text-sm text-muted">จัดการบิลสมาชิกและติดตามยอดค้างชำระ</p>
        </div>
        <form action={runMarkOverdue}>
          <button className="min-h-10 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-800 hover:bg-amber-100">
            อัปเดตบิลเลยกำหนด (Overdue)
          </button>
        </form>
      </div>

      <form action={createManualInvoice} className="mb-5 grid grid-cols-1 gap-2 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-5">
        <select name="memberId" required className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-2">
          <option value="">-- เลือกสมาชิก --</option>
          {members?.map((m) => (
            <option key={m.id} value={m.id}>{m.full_name || m.id.slice(0, 8)}</option>
          ))}
        </select>
        <select name="packageId" required className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
          {packages?.map((p) => (
            <option key={p.id} value={p.id}>{p.name} (฿{p.price})</option>
          ))}
        </select>
        <input name="dueDate" type="date" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" />
        <button className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-dark">
          + ออกบิลใหม่
        </button>
      </form>

      <div className="mb-4 flex flex-wrap gap-2">
        {tabLink("open", "รอชำระ / ค้างจ่าย")}
        {tabLink("overdue", "เลยกำหนด (Overdue)")}
        {tabLink("paid", "ชำระแล้ว")}
        {tabLink("all", "ทั้งหมด")}
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">บิล #</th>
              <th>สมาชิก</th>
              <th>แพ็กเกจ</th>
              <th>ยอดโอน (เศษสตางค์)</th>
              <th>ครบกำหนด</th>
              <th>สถานะ</th>
              <th className="pr-4 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {!invoices?.length && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted">ไม่มีบิลในหมวดนี้</td>
              </tr>
            )}
            {invoices?.map((inv) => {
              const member = (inv.profiles as { full_name?: string } | null)?.full_name;
              const pkg = (inv.packages as { name?: string } | null)?.name;
              return (
                <tr key={inv.id} className="border-t border-slate-100">
                  <td className="p-3 font-bold">#{inv.id}</td>
                  <td>{member || "-"}</td>
                  <td>{pkg || "-"}</td>
                  <td className="font-bold text-secondary">{formatTHB(inv.unique_amount)}</td>
                  <td>{inv.due_date ? formatThaiDate(inv.due_date) : "-"}</td>
                  <td>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      inv.status === "paid"
                        ? "bg-accent-green text-primary-dark"
                        : inv.status === "overdue"
                        ? "bg-red-100 text-danger"
                        : inv.status === "void"
                        ? "bg-slate-100 text-muted"
                        : "bg-amber-100 text-amber-800"
                    }`}>
                      {inv.status === "paid" ? "ชำระแล้ว" : inv.status === "overdue" ? "เลยกำหนด" : inv.status === "void" ? "ยกเลิก" : "รอชำระ"}
                    </span>
                  </td>
                  <td className="pr-4 text-right">
                    {(inv.status === "unpaid" || inv.status === "overdue") && (
                      <form action={voidInvoice} className="inline">
                        <input type="hidden" name="id" value={inv.id} />
                        <button className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-danger hover:bg-red-100">
                          ยกเลิกบิล
                        </button>
                      </form>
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
