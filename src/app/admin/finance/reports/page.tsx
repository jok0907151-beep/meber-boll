import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB, toMonthKey } from "@/lib/format";
import { getMonthlyFinanceReport } from "@/lib/finance/report-query";

export const instant = false;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const monthKey = month && /^\d{4}-\d{2}$/.test(month) ? month : toMonthKey();
  const { sb } = await requireStaff();
  const report = await getMonthlyFinanceReport(sb, monthKey);

  const maxTrend = Math.max(
    1,
    ...report.trend.flatMap((t) => [t.income, t.expense])
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">รายงานการเงินรายเดือน</h1>
          <p className="text-sm text-muted">ไม่นับรายการที่ถูก Void และไม่นับการโอนระหว่างกระเป๋า</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form className="flex items-center gap-2">
            <input
              type="month"
              name="month"
              defaultValue={monthKey}
              className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
            <button className="min-h-10 rounded-xl bg-secondary px-4 text-sm font-bold text-white">ดูรายงาน</button>
          </form>
          <a
            href={`/api/admin/finance/export/excel?month=${monthKey}`}
            className="inline-flex min-h-10 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-dark"
          >
            Export Excel (.xlsx)
          </a>
          <a
            href={`/api/admin/finance/export/pdf?month=${monthKey}`}
            className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50"
          >
            Export PDF (.pdf)
          </a>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">รายรับรวม ({monthKey})</p>
          <p className="mt-1 text-xl font-bold text-primary-dark">{formatTHB(report.totalIncome)}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">รายจ่ายรวม ({monthKey})</p>
          <p className="mt-1 text-xl font-bold text-danger">{formatTHB(report.totalExpense)}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">คงเหลือสุทธิ</p>
          <p className={`mt-1 text-xl font-bold ${report.netProfit >= 0 ? "text-secondary" : "text-danger"}`}>
            {formatTHB(report.netProfit)}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">บิลค้างชำระสะสม ({report.overdueList.length} บิล)</p>
          <p className="mt-1 text-xl font-bold text-warning">{formatTHB(report.totalOutstanding)}</p>
        </div>
      </div>

      <div className="mb-6 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-bold text-ink">เปรียบเทียบรายรับ - รายจ่าย 6 เดือนล่าสุด</h2>
        <div className="grid grid-cols-6 items-end gap-3 h-44">
          {report.trend.map((t) => {
            const incH = Math.max(4, Math.round((t.income / maxTrend) * 120));
            const expH = Math.max(4, Math.round((t.expense / maxTrend) * 120));
            return (
              <div key={t.month} className="flex flex-col items-center gap-1">
                <div className="flex items-end gap-1">
                  <div title={`รายรับ ${formatTHB(t.income)}`} style={{ height: `${incH}px` }} className="w-4 rounded-t bg-primary sm:w-6" />
                  <div title={`รายจ่าย ${formatTHB(t.expense)}`} style={{ height: `${expH}px` }} className="w-4 rounded-t bg-red-400 sm:w-6" />
                </div>
                <span className="text-xs text-muted">{t.month.slice(2)}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-primary" /> รายรับ</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red-400" /> รายจ่าย</span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-3 font-bold">สรุปแยกตามหมวดหมู่ ({monthKey})</div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">หมวดหมู่</th>
              <th>ประเภท</th>
              <th className="text-right">ยอดรวม</th>
              <th className="pr-4 text-right">สัดส่วน</th>
            </tr>
          </thead>
          <tbody>
            {report.categories.length === 0 && (
              <tr><td colSpan={4} className="p-6 text-center text-muted">ไม่มีข้อมูลในเดือนนี้</td></tr>
            )}
            {report.categories.map((c) => {
              const base = c.type === "income" ? report.totalIncome : report.totalExpense;
              const pct = base > 0 ? ((c.total / base) * 100).toFixed(1) : "0.0";
              return (
                <tr key={`${c.type}-${c.category}`} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{c.category}</td>
                  <td>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${c.type === "income" ? "bg-accent-green text-primary-dark" : "bg-red-100 text-danger"}`}>
                      {c.type === "income" ? "รายรับ" : "รายจ่าย"}
                    </span>
                  </td>
                  <td className="text-right font-bold">{formatTHB(c.total)}</td>
                  <td className="pr-4 text-right text-muted">{pct}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
