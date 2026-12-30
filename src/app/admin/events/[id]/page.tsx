import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  adminRegisterMemberToEvent,
  approveEventBudget,
  cancelEventFree,
  createInvoicesForEvent,
  recordClubExpenseFromEvent,
} from "../actions";

export const instant = false;

const BILLING_LABELS: Record<string, string> = {
  daily_or_monthly: "เก็บรายวัน / เหมาเดือน (28–3)",
  free_club_budget: "ฟรีสมาชิก — ขอใช้งบชมรม",
  shirt_copay: "ทำเสื้อ (สมาชิกจ่าย + ชมรมสมทบ)",
  club_tournament: "จัดแข่งขันชมรม — ใช้งบชมรมเต็ม",
};

export default async function AdminEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const eventId = Number(id);
  if (!eventId) notFound();

  const { user } = await requireRole(["owner", "finance", "coach"]);
  const admin = createAdminClient();

  const [
    { data: ev },
    { data: attendanceRows },
    { data: rsvpRows, error: rsvpErr },
    { data: approvalRows, error: approvalErr },
    { data: members },
    { data: memberships },
    { data: wallets },
    { data: categories },
  ] = await Promise.all([
    admin.from("events").select("*").eq("id", eventId).single(),
    admin.from("attendance").select("member_id, status, checked_at, proof_method").eq("event_id", eventId),
    admin.from("event_rsvps").select("*, profiles:member_id(full_name, nickname, member_code, member_code_10, is_goalkeeper)").eq("event_id", String(eventId)),
    admin.from("event_approvals").select("*, profiles:approver_id(full_name, role)").eq("event_id", eventId),
    admin.from("profiles").select("id, full_name, nickname, member_code, member_code_10, is_goalkeeper").eq("is_active", true).order("full_name"),
    admin.from("memberships").select("member_id, end_date").eq("status", "active"),
    admin.from("wallets").select("id, name, balance").eq("active", true).order("id"),
    admin.from("categories").select("id, name, type").eq("type", "expense").eq("active", true).order("sort_order"),
  ]);

  if (!ev) notFound();

  const now = new Date();
  const activeMonthlySet = new Set(
    (memberships ?? []).filter((m) => m.end_date && new Date(m.end_date) >= now).map((m) => m.member_id)
  );
  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));
  const rsvpMap = new Map((rsvpRows ?? []).map((r) => [r.member_id, r]));
  const attMap = new Map((attendanceRows ?? []).map((a) => [a.member_id, a]));

  const participantIds = Array.from(new Set([...attMap.keys(), ...rsvpMap.keys()]));
  const participants = participantIds.map((mid) => {
    const m = memberMap.get(mid);
    const att = attMap.get(mid);
    const rsvp = rsvpMap.get(mid);
    const isMonthly = activeMonthlySet.has(mid);
    const isGk = !!m?.is_goalkeeper;

    let payBadge = "ต้องเก็บเงิน";
    let badgeClass = "bg-amber-100 text-amber-800";
    if (ev.billing_mode === "free_club_budget" || ev.billing_mode === "club_tournament") {
      payBadge = "ฟรี (งบชมรม)";
      badgeClass = "bg-emerald-100 text-emerald-700";
    } else if (ev.billing_mode === "daily_or_monthly") {
      if (isMonthly) {
        payBadge = "เหมาเดือนจ่ายแล้ว ✓";
        badgeClass = "bg-emerald-100 text-emerald-700";
      } else if (isGk) {
        payBadge = "ผู้รักษาประตู (ฟรี) ✓";
        badgeClass = "bg-blue-100 text-blue-700";
      } else {
        payBadge = `รายวัน — เก็บ ฿${Number(ev.member_fee || 50).toFixed(0)}`;
      }
    } else if (ev.billing_mode === "shirt_copay") {
      payBadge = rsvp?.payment_status === "paid" ? "จ่ายแล้ว ✓" : `เก็บสมาชิก ฿${Number(ev.member_fee || 100).toFixed(0)} + ชมรม ฿${Number(ev.club_subsidy_per_person || 200).toFixed(0)}`;
      if (rsvp?.payment_status === "paid") badgeClass = "bg-emerald-100 text-emerald-700";
    }

    return {
      id: mid,
      name: m?.full_name ?? "สมาชิก",
      nickname: m?.nickname ?? null,
      code: m?.member_code_10 || m?.member_code || "-",
      checkedAt: att?.checked_at ?? rsvp?.responded_at ?? null,
      shirtSize: rsvp?.shirt_size ?? null,
      shirtNumber: rsvp?.shirt_number ?? null,
      sponsorName: rsvp?.sponsor_name ?? null,
      payBadge,
      badgeClass,
    };
  });

  const approvedList = (approvalRows ?? []).filter((a) => a.decision === "approved");
  const myApproval = (approvalRows ?? []).find((a) => a.approver_id === user.id);
  const reqApprovals = Number(ev.required_approvals ?? 0);
  const approvalSatisfied = reqApprovals === 0 || approvedList.length >= reqApprovals;
  const totalSubsidy = participants.length * Number(ev.club_subsidy_per_person ?? 0);
  const suggestedBudget = Number(ev.club_budget_total || totalSubsidy || 0);
  const sponsors: string[] = Array.isArray(ev.sponsors) ? ev.sponsors : [];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/events" className="text-xs font-bold text-primary hover:underline">← กลับหน้าปฏิทินกิจกรรม</Link>
          <h1 className="mt-1 text-2xl font-bold">{ev.title}</h1>
          <p className="text-xs text-muted">
            {new Date(ev.start_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}
            {" · "}📍 {ev.location} · รูปแบบ: <strong>{BILLING_LABELS[ev.billing_mode] ?? ev.billing_mode}</strong>
          </p>
          {(ev.reg_open_at || ev.reg_close_at) && (
            <p className="mt-0.5 text-xs text-secondary">
              🕒 เวลาเปิดลงทะเบียน: {ev.reg_open_at ? new Date(ev.reg_open_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" }) : "เปิดทันที"}
              {" → "}
              {ev.reg_close_at ? new Date(ev.reg_close_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" }) : "ไม่กำหนดปิด"}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!ev.is_cancelled && Number(ev.member_fee ?? 0) > 0 && (
            <form action={createInvoicesForEvent}>
              <input type="hidden" name="eventId" value={ev.id} />
              <button className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark">
                💰 ออกบิล PromptPay เรียกเก็บเงิน (ข้ามเหมา/ประตูฟรี)
              </button>
            </form>
          )}
          {!ev.is_cancelled && (
            <form action={cancelEventFree}>
              <input type="hidden" name="id" value={ev.id} />
              <button className="rounded-xl bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100">
                ยกเลิกฟรี (ฝนตก / คนไม่ครบ)
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Summary KPI Cards */}
      {(rsvpErr || approvalErr) && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-danger">
          ⚠ ฐานข้อมูลตารางลงทะเบียน/อนุมัติยังไม่ปลดล็อกสิทธิ์ ({rsvpErr?.message || approvalErr?.message}) — กรุณารันไฟล์ SQL 0018_production_ready_fix.sql ใน Supabase SQL Editor
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">ผู้ร่วมงาน / เช็กชื่อ</p>
          <p className="text-2xl font-bold text-primary">{participants.length} คน</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">ค่าเก็บสมาชิก/คน</p>
          <p className="text-2xl font-bold">฿{Number(ev.member_fee ?? 0).toLocaleString("th-TH")}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">ชมรมสมทบ / งบตั้งไว้</p>
          <p className="text-2xl font-bold text-secondary">
            ฿{suggestedBudget.toLocaleString("th-TH")}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">อนุมัติใช้งบชมรม</p>
          <p className={`text-xl font-bold ${approvalSatisfied ? "text-emerald-600" : "text-amber-600"}`}>
            {reqApprovals > 0 ? `${approvedList.length} / ${reqApprovals} คน` : "ไม่ต้องอนุมัติ"}
          </p>
        </div>
      </div>

      {sponsors.length > 0 && (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-muted">สปอนเซอร์ประจำกิจกรรม / เสื้อ:</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {sponsors.map((s) => (
              <span key={s} className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">⭐ {s}</span>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Admin Registration / Check-in by Name or Code */}
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">แอดมินลงทะเบียนให้ / กรอกรหัสประจำตัว</h2>
          <p className="text-xs text-muted">เลือกชื่อหรือพิมพ์รหัสประจำตัว (`member_code`, `member_code_10`, `PIN`) ระบบเช็กสิทธิ์เหมาเดือนและประตูฟรีให้อัตโนมัติ</p>
          <form action={adminRegisterMemberToEvent} className="space-y-2.5">
            <input type="hidden" name="eventId" value={ev.id} />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select name="memberId" className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">
                <option value="">-- เลือกชื่อสมาชิก --</option>
                {(members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} {m.nickname ? `(${m.nickname})` : ""} {m.is_goalkeeper ? "[ประตู]" : ""}
                  </option>
                ))}
              </select>
              <input name="regCode" placeholder="หรือกรอกรหัสสมาชิก / 10 หลัก / PIN" className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm" />
            </div>
            {ev.billing_mode === "shirt_copay" && (
              <div className="grid grid-cols-3 gap-2">
                <select name="shirtSize" className="min-h-10 rounded-xl border border-slate-200 px-2 text-xs">
                  <option value="">-- ไซส์เสื้อ --</option>
                  {["XS", "S", "M", "L", "XL", "2XL", "3XL"].map((sz) => <option key={sz} value={sz}>{sz}</option>)}
                </select>
                <input name="shirtNumber" placeholder="เบอร์เสื้อ" className="min-h-10 rounded-xl border border-slate-200 px-2 text-xs" />
                <input name="sponsorName" placeholder="สปอนเซอร์" className="min-h-10 rounded-xl border border-slate-200 px-2 text-xs" />
              </div>
            )}
            <button className="min-h-10 w-full rounded-xl bg-primary text-sm font-bold text-white">+ ลงทะเบียน / เช็กชื่อเข้างาน</button>
          </form>
        </section>

        {/* Budget Approval (3+ approvers) & Wallet Deduction */}
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">อนุมัติใช้งบชมรม & ตัดยอดกระเป๋าเงิน</h2>
          {reqApprovals > 0 && (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-bold">
                สถานะอนุมัติ: {approvedList.length} / {reqApprovals} คน {approvalSatisfied ? "✅ ผ่านเกณฑ์แล้ว" : "⏳ รอกรรมการอนุมัติ"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {approvedList.map((a) => (
                  <span key={a.id} className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    ✓ {(a.profiles as { full_name?: string } | null)?.full_name ?? "กรรมการ"}
                  </span>
                ))}
              </div>
              <form action={approveEventBudget} className="flex flex-wrap gap-2 pt-1">
                <input type="hidden" name="eventId" value={ev.id} />
                <input type="hidden" name="decision" value="approved" />
                <input name="comment" placeholder="หมายเหตุการอนุมัติ (ถ้ามี)" className="min-h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs" />
                <button className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                  {myApproval?.decision === "approved" ? "อัปเดตอนุมัติแล้ว" : "✓ กดอนุมัติ"}
                </button>
              </form>
            </div>
          )}

          {(suggestedBudget > 0 || ev.billing_mode !== "daily_or_monthly") && (
            <form action={recordClubExpenseFromEvent} className="space-y-2 pt-1">
              <input type="hidden" name="eventId" value={ev.id} />
              <div className="grid grid-cols-2 gap-2">
                <select name="walletId" required className="min-h-10 rounded-xl border border-slate-200 px-2 text-xs">
                  {(wallets ?? []).map((w) => (
                    <option key={w.id} value={w.id}>{w.name} (฿{Number(w.balance).toLocaleString("th-TH")})</option>
                  ))}
                </select>
                <select name="categoryId" required className="min-h-10 rounded-xl border border-slate-200 px-2 text-xs">
                  {(categories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input name="amount" type="number" step="0.01" defaultValue={suggestedBudget || ""} placeholder="จำนวนเงิน (บาท)" required className="min-h-10 w-36 rounded-xl border border-slate-200 px-3 text-xs" />
                <input name="note" placeholder="บันทึกการเบิกจ่ายงบชมรม" className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 text-xs" />
              </div>
              <button disabled={!approvalSatisfied} className="min-h-10 w-full rounded-xl bg-secondary text-xs font-bold text-white disabled:opacity-50">
                {approvalSatisfied ? "ตัดยอดเบิกจ่ายจากกระเป๋าเงินชมรม" : `ต้องอนุมัติครบ ${reqApprovals} คนก่อนตัดยอด`}
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Participant List Table */}
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-bold">รายชื่อผู้ลงทะเบียน / มาสนาม ({participants.length} คน)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-muted">
              <tr>
                <th className="p-2.5">สมาชิก</th>
                <th>รหัส</th>
                <th>สิทธิ์ / การเก็บเงิน</th>
                {ev.billing_mode === "shirt_copay" && <th>ไซส์ / เบอร์ / สปอนเซอร์</th>}
                <th>เวลาลงทะเบียน</th>
              </tr>
            </thead>
            <tbody>
              {participants.length === 0 && (
                <tr><td colSpan={5} className="p-6 text-center text-muted">ยังไม่มีผู้ลงทะเบียนในกิจกรรมนี้</td></tr>
              )}
              {participants.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="p-2.5 font-medium">{p.name} {p.nickname ? <span className="text-xs text-muted">({p.nickname})</span> : null}</td>
                  <td className="text-xs text-muted">{p.code}</td>
                  <td><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${p.badgeClass}`}>{p.payBadge}</span></td>
                  {ev.billing_mode === "shirt_copay" && (
                    <td className="text-xs">
                      {p.shirtSize || "-"} {p.shirtNumber ? `#${p.shirtNumber}` : ""} {p.sponsorName ? `· ⭐${p.sponsorName}` : ""}
                    </td>
                  )}
                  <td className="text-xs text-muted">
                    {p.checkedAt ? new Date(p.checkedAt).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" }) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
