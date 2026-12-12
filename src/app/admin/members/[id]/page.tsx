import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { formatTHB } from "@/lib/format";
import { calculateAge } from "@/lib/age";
import { MemberForm } from "@/components/admin/member-form";
import {
  addMembershipAdmin,
  createInvoiceForMember,
  toggleMemberActive,
  updateMemberFull,
  updateMemberRole,
  updateMembershipStatus,
} from "../actions";

export const instant = false;

function defaultEndDate() {
  return new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
}

export default async function MemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, profile: me } = await requireRole(["owner", "finance", "coach"]);

  const [{ data: member }, { data: memberships }, { data: invoices }, { data: packages }, { data: ageRow }] =
    await Promise.all([
      sb.from("profiles").select("*").eq("id", id).single(),
      sb
        .from("memberships")
        .select("id, start_date, end_date, status, packages(name)")
        .eq("member_id", id)
        .order("end_date", { ascending: false }),
      sb.from("invoices").select("id, unique_amount, status, due_date").eq("member_id", id).order("id", { ascending: false }).limit(20),
      sb.from("packages").select("id, name, price, duration_days").eq("active", true).order("id"),
      sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
    ]);

  if (!member) notFound();
  const ageGroups: string[] = Array.isArray(ageRow?.value)
    ? ageRow.value
    : ["U8", "U10", "U12", "U14", "U16", "U18", "Open", "Veteran"];
  const canEdit = ["owner", "finance"].includes(me.role);
  const age = calculateAge(member.birth_date);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-6 py-6">
      <Link href="/admin/members" className="text-sm font-bold text-secondary hover:underline">
        ← กลับรายชื่อสมาชิก
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{member.full_name || "ไม่ระบุชื่อ"}</h1>
            {member.nickname && <span className="text-base text-muted">({member.nickname})</span>}
            <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${member.is_active ? "bg-accent-green text-primary-dark" : "bg-red-100 text-danger"}`}>
              {member.is_active ? "เปิดใช้งาน" : "ปิดใช้งาน"}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            รหัส: {member.member_code || "-"} · รุ่น: {member.age_group || "-"} {age !== null ? `(${age} ปี)` : ""} · ตำแหน่ง: {member.position || "-"} {member.jersey_number ? `#${member.jersey_number}` : ""}
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/admin/members/${member.id}/card`}
              className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50"
            >
              🖨️ พิมพ์บัตร QR
            </Link>
            <Link
              href="/admin/lineage"
              className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-secondary hover:bg-slate-50"
            >
              ผังสายรหัส →
            </Link>
            <form action={toggleMemberActive}>
              <input type="hidden" name="memberId" value={member.id} />
              <input type="hidden" name="current" value={String(member.is_active)} />
              <button className={`min-h-10 rounded-xl px-4 text-sm font-bold ${
                member.is_active ? "bg-red-50 text-danger hover:bg-red-100" : "bg-primary text-white hover:bg-primary-dark"
              }`}>
                {member.is_active ? "ปิดการใช้งานสมาชิก" : "เปิดใช้งานสมาชิก"}
              </button>
            </form>
          </div>
        )}
      </div>

      {canEdit && (
        <MemberForm
          mode="edit"
          initial={member}
          ageGroups={ageGroups}
          action={updateMemberFull}
        />
      )}

      {me.role === "owner" && (
        <form action={updateMemberRole} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-5 shadow-sm">
          <input type="hidden" name="memberId" value={member.id} />
          <span className="text-sm font-bold text-ink">บทบาทสิทธิ์ในระบบ (Owner เท่านั้น):</span>
          <select name="role" defaultValue={member.role} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
            <option value="member">member (สมาชิกทั่วไป)</option>
            <option value="coach">coach (โค้ชเช็กชื่อ/ตารางซ้อม)</option>
            <option value="finance">finance (แอดมินการเงิน)</option>
            <option value="owner">owner (เจ้าของชมรม)</option>
          </select>
          <button className="min-h-10 rounded-xl bg-secondary px-4 text-sm font-bold text-white">บันทึกสิทธิ์</button>
        </form>
      )}

      {canEdit && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <form action={addMembershipAdmin} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="font-bold text-ink">เพิ่ม / ต่ออายุแพ็กเกจให้สมาชิกโดยตรง</h2>
            <input type="hidden" name="memberId" value={member.id} />
            <select name="packageId" required className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              {packages?.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.duration_days} วัน)</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-muted">วันเริ่มต้น</label>
                <input name="startDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">วันหมดอายุ</label>
                <input name="endDate" type="date" defaultValue={defaultEndDate()} required className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              </div>
            </div>
            <select name="status" className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
              <option value="active">active (ใช้งานอยู่)</option>
              <option value="suspended">suspended (พักชั่วคราว)</option>
              <option value="expired">expired (หมดอายุ)</option>
            </select>
            <button className="min-h-10 w-full rounded-xl bg-primary text-sm font-bold text-white">+ บันทึกแพ็กเกจ</button>
          </form>

          <form action={createInvoiceForMember} className="flex flex-col justify-between space-y-3 rounded-2xl bg-white p-5 shadow-sm">
            <div>
              <h2 className="font-bold text-ink">ออกบิลเก็บเงินสมาชิก (PromptPay / เงินสด)</h2>
              <p className="mt-1 text-xs text-muted">ระบบจะสุ่มยอดเศษสตางค์ให้ไม่ซ้ำและส่งไปที่หน้าสมาชิกทันที</p>
              <select name="packageId" className="mt-3 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
                {packages?.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatTHB(p.price)})</option>)}
              </select>
            </div>
            <button className="min-h-10 w-full rounded-xl bg-secondary text-sm font-bold text-white">+ ออกบิลใหม่</button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold">ประวัติและสถานะแพ็กเกจ</h2>
          <div className="space-y-3 text-sm">
            {!memberships?.length && <p className="text-muted">ยังไม่มีประวัติ</p>}
            {memberships?.map((ms) => (
              <div key={ms.id} className="rounded-xl border border-slate-100 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{(ms.packages as { name?: string } | null)?.name ?? "แพ็กเกจ"}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    ms.status === "active" ? "bg-accent-green text-primary-dark" : ms.status === "suspended" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-danger"
                  }`}>
                    {ms.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">{ms.start_date} → {ms.end_date}</p>
                {canEdit && (
                  <form action={updateMembershipStatus} className="mt-2 flex flex-wrap gap-1.5">
                    <input type="hidden" name="membershipId" value={ms.id} />
                    <input type="hidden" name="memberId" value={member.id} />
                    <input name="endDate" type="date" defaultValue={ms.end_date} className="rounded-lg border border-slate-200 px-2 py-1 text-xs" />
                    <select name="status" defaultValue={ms.status} className="rounded-lg border border-slate-200 px-2 py-1 text-xs">
                      <option value="active">active</option>
                      <option value="suspended">suspended</option>
                      <option value="expired">expired</option>
                    </select>
                    <button className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-ink hover:bg-slate-200">อัปเดต</button>
                  </form>
                )}
              </div>
            ))}
          </div>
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
