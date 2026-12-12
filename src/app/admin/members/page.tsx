import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";

export const instant = false;

type Search = { q?: string; age?: string; role?: string };

export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { sb } = await requireRole(["owner", "finance", "coach"]);

  let query = sb
    .from("profiles")
    .select("id, full_name, phone, role, age_group, jersey_number, line_user_id")
    .order("full_name");

  if (sp.age) query = query.eq("age_group", sp.age);
  if (sp.role) query = query.eq("role", sp.role);
  if (sp.q) query = query.or(`full_name.ilike.%${sp.q}%,phone.ilike.%${sp.q}%`);

  const [{ data: members }, { data: ageRow }] = await Promise.all([
    query.limit(100),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
  ]);
  const ageGroups: string[] = Array.isArray(ageRow?.value) ? ageRow.value : ["U8", "U10", "U12", "U14", "U16", "U18", "Open"];

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <h1 className="mb-4 text-2xl font-bold">จัดการสมาชิก ({members?.length ?? 0})</h1>

      <form className="mb-4 flex flex-wrap gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="ค้นหาชื่อ หรือ เบอร์โทร" className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm" />
        <select name="age" defaultValue={sp.age ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกรุ่นอายุ</option>
          {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select name="role" defaultValue={sp.role ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกบทบาท</option>
          <option value="member">member</option>
          <option value="coach">coach</option>
          <option value="finance">finance</option>
          <option value="owner">owner</option>
        </select>
        <button className="min-h-10 rounded-xl bg-secondary px-4 text-sm font-bold text-white">ค้นหา</button>
      </form>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr>
              <th className="p-3">ชื่อ-นามสกุล</th>
              <th>เบอร์โทร</th>
              <th>รุ่นอายุ</th>
              <th>เบอร์เสื้อ</th>
              <th>บทบาท</th>
              <th>LINE</th>
              <th className="pr-4 text-right">ดูรายละเอียด</th>
            </tr>
          </thead>
          <tbody>
            {!members?.length && (
              <tr><td colSpan={7} className="p-6 text-center text-muted">ไม่พบสมาชิก</td></tr>
            )}
            {members?.map((m) => (
              <tr key={m.id} className="border-t border-slate-100">
                <td className="p-3 font-medium">{m.full_name || "-"}</td>
                <td>{m.phone || "-"}</td>
                <td>{m.age_group || "-"}</td>
                <td>{m.jersey_number || "-"}</td>
                <td><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold">{m.role}</span></td>
                <td>{m.line_user_id ? "✅" : "-"}</td>
                <td className="pr-4 text-right">
                  <Link href={`/admin/members/${m.id}`} className="text-xs font-bold text-secondary hover:underline">
                    จัดการ →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
