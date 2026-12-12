import { requireStaff } from "@/lib/auth/require-staff";
import { formatTHB } from "@/lib/format";
import { createPackage, togglePackageActive } from "./actions";

export const instant = false;

export default async function PackagesPage() {
  const { sb } = await requireStaff();
  const { data: packages } = await sb.from("packages").select("*").order("id");

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-6">
      <h1 className="mb-4 text-2xl font-bold">แพ็กเกจสมาชิก</h1>

      <form action={createPackage} className="mb-6 grid grid-cols-1 gap-2 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-4">
        <input name="name" required placeholder="ชื่อแพ็กเกจ เช่น รายเดือน" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-2" />
        <input name="price" type="number" step="0.01" min="0" required placeholder="ราคา (บาท)" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" />
        <div className="flex gap-2">
          <input name="durationDays" type="number" min="1" required placeholder="จำนวนวัน" className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          <button className="min-h-11 shrink-0 rounded-xl bg-primary px-4 text-sm font-bold text-white">+ เพิ่ม</button>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">ชื่อแพ็กเกจ</th>
              <th>ราคา</th>
              <th>ระยะเวลา</th>
              <th>สถานะ</th>
              <th className="pr-4 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {packages?.map((p) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="p-3 font-medium">{p.name}</td>
                <td className="font-bold text-secondary">{formatTHB(p.price)}</td>
                <td>{p.duration_days} วัน</td>
                <td>{p.active ? "เปิดใช้งาน" : "ปิดใช้งาน"}</td>
                <td className="pr-4 text-right">
                  <form action={togglePackageActive} className="inline">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="active" value={String(p.active)} />
                    <button className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold hover:bg-slate-50">
                      {p.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
