import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { formatTHB } from "@/lib/format";
import { createInvoiceForMember, updateMemberAdmin, updateMemberRole } from "../actions";

export const instant = false;

export default async function MemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, profile: me } = await requireRole(["owner", "finance", "coach"]);

  const [{ data: member }, { data: memberships }, { data: invoices }, { data: packages }, { data: ageRow }] =
    await Promise.all([
      sb.from("profiles").select("*").eq("id", id).single(),
      sb.from("memberships").select("id, start_date, end_date, packages(name)").eq("member_id", id).order("end_date", { ascending: false }),
      sb.from("invoices").select("id, unique_amount, status, due_date").eq("member_id", id).order("id", { ascending: false }).limit(20),
      sb.from("packages").select("id, name, price").eq("active", true).order("id"),
      sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
    ]);

  if (!member) notFound();
  const ageGroups: string[] = Array.isArray(ageRow?.value) ? ageRow.value : ["U8", "U10", "U12", "U14", "U16", "U18", "Open"];

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 px-6 py-6">
      <Link href="/admin/members" className="text-sm font-bold text-secondary hover:underline">
        ← กลับรายชื่อสมาชิก
      </Link>

      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-bold">{member.full_name || "ไม่ระบุชื่อ"}</h1>
        <p className="text-sm text-muted">
          เบอร์: {member.phone || "-"} · บัญชีโอน: {member.bank_account_name || "-"} · ผู้ปกครอง: {member.parent_name || "-"}
        </p>

        {["owner", "finance"].includes(me.role) && (
          <form action={updateMemberAdmin} className="mt-4 flex flex-wrap gap-2">
            <input type="hidden" name="memberId" value={member.id} />
            <select name="ageGroup" defaultValue={member.age_group ?? ""} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">-- รุ่นอายุ --</option>
              {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <input name="jerseyNumber" defaultValue={member.jersey_number ?? ""} placeholder="เบอร์เสื้อ" className="min-h-10 w-28 rounded-xl border border-slate-200 px-3 text-sm" />
            <button className="min-h-10 rounded-xl bg-primary px-4 text-sm font-bold text-white">บันทึกข้อมูล</button>
          </form>
        )}

        {me.role === "owner" && (
          <form action={updateMemberRole} className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
            <input type="hidden" name="memberId" value={member.id} />
            <span className="text-xs font-bold text-muted">สิทธิ์ผู้ใช้ (Owner เท่านั้น):</span>
            <select name="role" defaultValue={member.role} className="min-h-9 rounded-xl border border-slate-200 px-3 text-sm">
              <option value="member">member</option>
              <option value="coach">coach</option>
              <option value="finance">finance</option>
              <option value="owner">owner</option>
            </select>
            <button className="min-h-9 rounded-xl bg-secondary px-3 text-xs font-bold text-white">เปลี่ยนสิทธิ์</button>
          </form>
        )}
      </div>

      {["owner", "finance"].includes(me.role) && (
        <form action={createInvoiceForMember} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-5 shadow-sm">
          <input type="hidden" name="memberId" value={member.id} />
          <span className="text-sm font-bold">ออกบิลใหม่ให้สมาชิก:</span>
          <select name="packageId" className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm">
            {packages?.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatTHB(p.price)})</option>)}
          </select>
          <button className="min-h-10 rounded-xl bg-primary px-4 text-sm font-bold text-white">+ ออกบิล</button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold">ประวัติแพ็กเกจ</h2>
          <ul className="space-y-2 text-sm">
            {!memberships?.length && <li className="text-muted">ยังไม่มีประวัติ</li>}
            {memberships?.map((ms) => (
              <li key={ms.id} className="flex justify-between border-b border-slate-100 pb-2">
                <span>{(ms.packages as { name?: string } | null)?.name}</span>
                <span className="text-xs text-muted">{ms.start_date} → {ms.end_date}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold">ประวัติบิล</h2>
          <ul className="space-y-2 text-sm">
            {!invoices?.length && <li className="text-muted">ยังไม่มีบิล</li>}
            {invoices?.map((inv) => (
              <li key={inv.id} className="flex justify-between border-b border-slate-100 pb-2">
                <span>#{inv.id} · {formatTHB(inv.unique_amount)}</span>
                <span className="text-xs font-bold">{inv.status}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
