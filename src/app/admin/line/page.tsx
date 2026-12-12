import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { BroadcastForm } from "./broadcast-form";

export const instant = false;

const AGE_GROUPS = [
  { group: "all", label: "สมาชิกทุกคน" },
  { group: "U8", label: "รุ่น U8" },
  { group: "U10", label: "รุ่น U10" },
  { group: "U12", label: "รุ่น U12" },
  { group: "U14", label: "รุ่น U14" },
  { group: "U16", label: "รุ่น U16" },
  { group: "Open", label: "รุ่น Open / ผู้ใหญ่" },
];

export default async function AdminLinePage() {
  const { sb } = await requireStaff();
  const [{ data: linked }, { data: logs }] = await Promise.all([
    sb.from("profiles").select("age_group").not("line_user_id", "is", null),
    sb.from("line_notifications").select("id, type, status, error_message, created_at").order("id", { ascending: false }).limit(30),
  ]);

  const groups = AGE_GROUPS.map((g) => ({
    ...g,
    count: g.group === "all"
      ? (linked ?? []).length
      : (linked ?? []).filter((p) => p.age_group === g.group).length,
  }));

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">LINE OA & Broadcast</h1>
          <p className="text-sm text-muted">ส่งประกาศและแจ้งเตือนตรงถึง LINE ของสมาชิกตามรุ่นอายุ</p>
        </div>
        <Link
          href="/admin/settings"
          className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50"
        >
          ตั้งค่า Auto-Match v2 →
        </Link>
      </div>

      <BroadcastForm groups={groups} />

      <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-3 font-bold">ประวัติการส่งแจ้งเตือนล่าสุด</div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">เวลา</th>
              <th>ประเภท</th>
              <th>สถานะ</th>
              <th>หมายเหตุ</th>
            </tr>
          </thead>
          <tbody>
            {!logs?.length && (
              <tr><td colSpan={4} className="p-6 text-center text-muted">ยังไม่มีประวัติการส่ง</td></tr>
            )}
            {logs?.map((l) => (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="p-3 text-xs">{new Date(l.created_at).toLocaleString("th-TH")}</td>
                <td className="font-medium">{l.type}</td>
                <td>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    l.status === "sent" ? "bg-accent-green text-primary-dark" : l.status === "failed" ? "bg-red-100 text-danger" : "bg-slate-100 text-muted"
                  }`}>
                    {l.status}
                  </span>
                </td>
                <td className="text-xs text-muted">{l.error_message ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
