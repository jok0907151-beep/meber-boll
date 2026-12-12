import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { createCategory, toggleCategoryActive } from "./actions";

export const instant = false;

export default async function CategoriesPage() {
  const { sb } = await requireStaff();
  const { data: categories } = await sb
    .from("categories")
    .select("id, name, type, active")
    .order("type")
    .order("id");

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-6">
      <Link href="/admin/finance" className="text-sm font-bold text-secondary hover:underline">
        ← กลับภาพรวมการเงิน
      </Link>
      <h1 className="mt-2 mb-4 text-2xl font-bold">หมวดหมู่รายรับ-รายจ่าย</h1>

      <form action={createCategory} className="mb-6 flex flex-wrap gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <input
          name="name"
          required
          placeholder="ชื่อหมวดหมู่ เช่น ค่าซักชุดแข่ง"
          className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
        />
        <select name="type" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="expense">รายจ่าย</option>
          <option value="income">รายรับ</option>
        </select>
        <button className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white hover:bg-primary-dark">
          + เพิ่มหมวดหมู่
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">ชื่อหมวดหมู่</th>
              <th>ประเภท</th>
              <th>สถานะ</th>
              <th className="pr-4 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {categories?.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="p-3 font-medium">{c.name}</td>
                <td>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${c.type === "income" ? "bg-accent-green text-primary-dark" : "bg-red-100 text-danger"}`}>
                    {c.type === "income" ? "รายรับ" : "รายจ่าย"}
                  </span>
                </td>
                <td>{c.active ? "ใช้งาน" : "ปิดใช้งาน"}</td>
                <td className="pr-4 text-right">
                  <form action={toggleCategoryActive} className="inline">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="active" value={String(c.active)} />
                    <button className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold hover:bg-slate-50">
                      {c.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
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
