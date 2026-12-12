import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { AuditDiffDialog } from "@/components/finance/audit-diff-dialog";

export const instant = false;

type Search = { entity?: string; action?: string; page?: string };

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const pageSize = 50;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { sb } = await requireStaff();
  let q = sb
    .from("audit_logs")
    .select("id, actor_id, action, entity, entity_id, before, after, at", { count: "exact" })
    .order("id", { ascending: false })
    .range(from, to);

  if (sp.entity) q = q.eq("entity", sp.entity);
  if (sp.action) q = q.eq("action", sp.action);

  const [{ data: logs, count }, { data: profiles }] = await Promise.all([
    q,
    sb.from("profiles").select("id, full_name"),
  ]);

  const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <h1 className="mb-1 text-2xl font-bold text-ink">Audit Log</h1>
      <p className="mb-5 text-sm text-muted">ประวัติการทำรายการสำคัญในระบบ (แก้ไขหรือลบไม่ได้)</p>

      <form className="mb-4 flex flex-wrap gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <select name="entity" defaultValue={sp.entity ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกตาราง (Entity)</option>
          <option value="payment">payment</option>
          <option value="transaction">transaction</option>
          <option value="invoice">invoice</option>
          <option value="payable">payable</option>
          <option value="cash_close">cash_close</option>
        </select>
        <input
          name="action"
          defaultValue={sp.action ?? ""}
          placeholder="Action เช่น approve, void, cron_monthly_invoices"
          className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
        />
        <button className="min-h-10 rounded-xl bg-secondary px-4 text-sm font-bold text-white">กรอง</button>
      </form>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">#</th>
              <th>เวลา</th>
              <th>ผู้ดำเนินการ</th>
              <th>Action</th>
              <th>Entity</th>
              <th className="pr-4 text-right">รายละเอียด</th>
            </tr>
          </thead>
          <tbody>
            {!logs?.length && (
              <tr><td colSpan={6} className="p-6 text-center text-muted">ยังไม่มีประวัติ</td></tr>
            )}
            {logs?.map((l) => (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="p-3 text-xs text-muted">{l.id}</td>
                <td className="text-xs">{new Date(l.at).toLocaleString("th-TH")}</td>
                <td className="font-medium">{l.actor_id ? nameMap.get(l.actor_id) ?? l.actor_id.slice(0, 8) : "System / Cron"}</td>
                <td><span className="rounded-full bg-accent-blue px-2.5 py-0.5 text-xs font-bold text-secondary">{l.action}</span></td>
                <td className="text-xs text-muted">{l.entity} #{l.entity_id ?? "-"}</td>
                <td className="pr-4 text-right">
                  <AuditDiffDialog id={l.id} action={l.action} before={l.before} after={l.after} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>หน้า {page} จาก {totalPages} (ทั้งหมด {count ?? 0} รายการ)</span>
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={`/admin/audit-logs?page=${page - 1}`} className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-bold text-ink">
              ← ก่อนหน้า
            </Link>
          )}
          {page < totalPages && (
            <Link href={`/admin/audit-logs?page=${page + 1}`} className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-bold text-ink">
              ถัดไป →
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
