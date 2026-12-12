import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { calculateAge } from "@/lib/age";
import { toggleMemberActive } from "./actions";

export const instant = false;

type Search = { q?: string; age?: string; role?: string; active?: string };

export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { sb, profile: me } = await requireRole(["owner", "finance", "coach"]);

  let query = sb
    .from("profiles")
    .select("id, member_code, full_name, nickname, phone, role, birth_date, age_group, position, jersey_number, is_active, line_user_id")
    .order("is_active", { ascending: false })
    .order("full_name");

  if (sp.age) query = query.eq("age_group", sp.age);
  if (sp.role) query = query.eq("role", sp.role);
  if (sp.active === "true") query = query.eq("is_active", true);
  if (sp.active === "false") query = query.eq("is_active", false);
  if (sp.q) {
    query = query.or(
      `full_name.ilike.%${sp.q}%,nickname.ilike.%${sp.q}%,phone.ilike.%${sp.q}%,member_code.ilike.%${sp.q}%`
    );
  }

  const [{ data: members }, { data: ageRow }] = await Promise.all([
    query.limit(200),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
  ]);
  const ageGroups: string[] = Array.isArray(ageRow?.value)
    ? ageRow.value
    : ["U8", "U10", "U12", "U14", "U16", "U18", "Open", "Veteran"];
  const canEdit = ["owner", "finance"].includes(me.role);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">จัดการสมาชิก ({members?.length ?? 0})</h1>
          <p className="text-sm text-muted">เพิ่ม แก้ไข เปิด-ปิดสถานะสมาชิก รุ่นอายุ และแพ็กเกจ</p>
        </div>
        {canEdit && (
          <Link
            href="/admin/members/new"
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-white hover:bg-primary-dark"
          >
            + เพิ่มสมาชิกใหม่
          </Link>
        )}
      </div>

      <form className="mb-4 flex flex-wrap gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="ค้นหาชื่อ, ชื่อเล่น, รหัสสมาชิก หรือ เบอร์โทร"
          className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
        />
        <select name="age" defaultValue={sp.age ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกรุ่นอายุ</option>
          {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select name="active" defaultValue={sp.active ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
          <option value="">ทุกสถานะ</option>
          <option value="true">เปิดใช้งาน (Active)</option>
          <option value="false">ปิดใช้งาน (Inactive)</option>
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
              <th className="p-3">รหัส</th>
              <th>ชื่อ-นามสกุล (ชื่อเล่น)</th>
              <th>อายุ / รุ่น</th>
              <th>ตำแหน่ง / เบอร์</th>
              <th>สถานะสมาชิก</th>
              <th>บทบาท</th>
              <th className="pr-4 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {!members?.length && (
              <tr><td colSpan={7} className="p-6 text-center text-muted">ไม่พบสมาชิก</td></tr>
            )}
            {members?.map((m) => {
              const age = calculateAge(m.birth_date);
              return (
                <tr key={m.id} className={`border-t border-slate-100 ${!m.is_active ? "bg-slate-50/70 opacity-70" : ""}`}>
                  <td className="p-3 text-xs font-bold text-muted">{m.member_code || "-"}</td>
                  <td>
                    <p className="font-medium text-ink">
                      {m.full_name || "-"} {m.nickname ? <span className="text-muted">({m.nickname})</span> : null}
                    </p>
                    <p className="text-xs text-muted">{m.phone || "-"} {m.line_user_id ? "· LINE ✅" : ""}</p>
                  </td>
                  <td>
                    <span className="font-bold text-secondary">{m.age_group || "-"}</span>
                    {age !== null && <p className="text-xs text-muted">{age} ปี</p>}
                  </td>
                  <td className="text-xs">
                    {m.position || "-"} {m.jersey_number ? `(#${m.jersey_number})` : ""}
                  </td>
                  <td>
                    {canEdit ? (
                      <form action={toggleMemberActive}>
                        <input type="hidden" name="memberId" value={m.id} />
                        <input type="hidden" name="current" value={String(m.is_active)} />
                        <button
                          type="submit"
                          title="กดเพื่อเปิด/ปิดสถานะ"
                          className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                            m.is_active
                              ? "bg-accent-green text-primary-dark hover:bg-green-200"
                              : "bg-red-100 text-danger hover:bg-red-200"
                          }`}
                        >
                          {m.is_active ? "● เปิดใช้งาน" : "○ ปิดใช้งาน"}
                        </button>
                      </form>
                    ) : (
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${m.is_active ? "bg-accent-green text-primary-dark" : "bg-red-100 text-danger"}`}>
                        {m.is_active ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                      </span>
                    )}
                  </td>
                  <td><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold">{m.role}</span></td>
                  <td className="pr-4 text-right">
                    <Link href={`/admin/members/${m.id}`} className="text-xs font-bold text-secondary hover:underline">
                      แก้ไข / แพ็กเกจ →
                    </Link>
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
