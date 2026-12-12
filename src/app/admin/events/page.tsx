import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { createEvent, deleteEvent } from "./actions";

export const instant = false;

export default async function AdminEventsPage() {
  const { sb } = await requireRole(["owner", "coach"]);
  const [{ data: events }, { data: ageRow }] = await Promise.all([
    sb.from("events").select("id, type, title, start_at, location, age_group, attendance(count)").order("start_at", { ascending: false }).limit(50),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
  ]);
  const ageGroups: string[] = Array.isArray(ageRow?.value) ? ageRow.value : ["U8", "U10", "U12", "U14", "U16", "U18", "Open"];

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">ตารางซ้อม & กิจกรรม</h1>
          <p className="text-sm text-muted">สร้างตารางฝึกซ้อมและแข่งขัน</p>
        </div>
        <Link href="/coach/scan" className="rounded-xl bg-secondary px-4 py-2.5 text-sm font-bold text-white">
          เปิดหน้าสแกนเช็กชื่อ →
        </Link>
      </div>

      <form action={createEvent} className="mb-6 grid grid-cols-1 gap-2 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-5">
        <input name="title" required placeholder="หัวข้อ เช่น ซ้อมเย็น U12" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-2" />
        <select name="type" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="training">ฝึกซ้อม</option>
          <option value="match">แข่งขัน</option>
        </select>
        <input name="startAt" type="datetime-local" required className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" />
        <select name="ageGroup" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกรุ่นอายุ</option>
          {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <input name="location" defaultValue="สนามคลองเรียน 2" placeholder="สถานที่" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-4" />
        <button className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white">+ เพิ่มกิจกรรม</button>
      </form>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">วัน-เวลา</th>
              <th>กิจกรรม</th>
              <th>รุ่นอายุ</th>
              <th>สถานที่</th>
              <th>เช็กชื่อ</th>
              <th className="pr-4 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {!events?.length && <tr><td colSpan={6} className="p-6 text-center text-muted">ยังไม่มีกิจกรรม</td></tr>}
            {events?.map((ev) => {
              const cnt = (ev.attendance as unknown as { count: number }[])?.[0]?.count ?? 0;
              return (
                <tr key={ev.id} className="border-t border-slate-100">
                  <td className="p-3 text-xs">{new Date(ev.start_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="font-medium">{ev.title}</td>
                  <td>{ev.age_group ?? "ทุกรุ่น"}</td>
                  <td>{ev.location}</td>
                  <td className="font-bold text-primary-dark">{cnt} คน</td>
                  <td className="pr-4 text-right">
                    <form action={deleteEvent} className="inline">
                      <input type="hidden" name="id" value={ev.id} />
                      <button className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-danger">ลบ</button>
                    </form>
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
