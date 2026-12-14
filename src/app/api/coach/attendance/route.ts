import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyMemberQr } from "@/lib/qr-token";
import { notifyMember } from "@/lib/line/notify";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: me } = await sb.from("profiles").select("role, full_name").eq("id", user.id).single();
  if (!me || !["owner", "finance", "coach"].includes(me.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { event_id, member_id, mode = "qr" } = (await req.json().catch(() => ({}))) as {
    event_id?: number;
    member_id?: string;
    mode?: "qr" | "manual";
  };
  if (!event_id || !member_id) {
    return NextResponse.json({ error: "missing event_id or member_id" }, { status: 400 });
  }

  const admin = createAdminClient();
  let resolvedMemberId = member_id;
  let proofMethod = "manual";

  if (mode === "qr") {
    const verified = verifyMemberQr(member_id, false);
    if (!verified.valid || !verified.memberId) {
      return NextResponse.json({ error: "QR หมดอายุหรือไม่ถูกต้อง กรุณารีเฟรชบัตรสมาชิก" }, { status: 400 });
    }
    resolvedMemberId = verified.memberId;
    proofMethod = verified.isDynamic ? "qr_dynamic" : "qr_static";
  }

  const [{ data: member }, { data: ms }, { data: confirmFlag }, { data: ev }] = await Promise.all([
    admin.from("profiles").select("id, full_name, age_group, is_active, is_goalkeeper").eq("id", resolvedMemberId).maybeSingle(),
    admin
      .from("memberships")
      .select("end_date")
      .eq("member_id", resolvedMemberId)
      .eq("status", "active")
      .order("end_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from("settings").select("value").eq("key", "require_member_confirm_manual").maybeSingle(),
    admin.from("events").select("title, billing_mode, member_fee, reg_open_at, reg_close_at, is_cancelled").eq("id", event_id).maybeSingle(),
  ]);

  if (!member) return NextResponse.json({ error: "ไม่พบสมาชิกจาก QR นี้" }, { status: 404 });
  if (member.is_active === false) {
    return NextResponse.json({ error: `บัญชีของ ${member.full_name} ถูกปิดใช้งานอยู่` }, { status: 403 });
  }
  if (ev?.is_cancelled) {
    return NextResponse.json({ error: `กิจกรรม "${ev.title}" ถูกยกเลิกฟรีแล้ว` }, { status: 400 });
  }
  const nowMs = Date.now();
  if (ev?.reg_open_at && nowMs < new Date(ev.reg_open_at).getTime()) {
    return NextResponse.json({ error: "ยังไม่ถึงเวลาเปิดลงทะเบียนของกิจกรรมนี้" }, { status: 400 });
  }
  if (ev?.reg_close_at && nowMs > new Date(ev.reg_close_at).getTime()) {
    return NextResponse.json({ error: "หมดเวลาเปิดรับลงทะเบียนของกิจกรรมนี้แล้ว" }, { status: 400 });
  }

  const needConfirm = mode === "manual" && confirmFlag?.value !== false && confirmFlag?.value !== "false";
  const attStatus = needConfirm ? "pending_confirm" : "present";

  const { error } = await admin.from("attendance").upsert(
    {
      event_id,
      member_id: resolvedMemberId,
      status: attStatus,
      proof_method: needConfirm ? "manual_pending" : proofMethod,
      checked_by: user.id,
      checked_at: new Date().toISOString(),
      confirmed_at: needConfirm ? null : new Date().toISOString(),
    },
    { onConflict: "event_id,member_id" }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (needConfirm) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://meber-boll.vercel.app";
    await notifyMember(resolvedMemberId, "attendance_confirm", `att_confirm:${event_id}:${resolvedMemberId}:${Date.now()}`, [
      {
        type: "text",
        text: `🔔 ${me.full_name || "โค้ช/แอดมิน"} กดเช็กชื่อให้คุณในกิจกรรม "${ev?.title ?? "ซ้อม"}"\nกรุณากดยืนยันว่าคุณมาจริงที่: ${appUrl}/member`,
      },
    ]).catch(() => {});
  }

  const hasMonthly = ms?.end_date ? new Date(ms.end_date) >= new Date() : false;
  const isFreeEvent = ev?.billing_mode === "free_club_budget" || ev?.billing_mode === "club_tournament" || !!member.is_goalkeeper;
  const active = hasMonthly || isFreeEvent;
  const billingLabel = isFreeEvent
    ? "ฟรี (ผู้รักษาประตู / งบชมรม)"
    : hasMonthly
      ? "เหมาจ่ายรายเดือน ✓"
      : `รายวัน — เก็บ ฿${Number(ev?.member_fee || 50)}`;

  return NextResponse.json({
    ok: true,
    pendingConfirm: needConfirm,
    member: { id: member.id, fullName: member.full_name, ageGroup: member.age_group, active, billingLabel },
  });
}
