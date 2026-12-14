import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateUniqueAmount } from "@/lib/finance/unique-amount";
import { promptpayPayload } from "@/lib/promptpay";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: me } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (!me || !["owner", "finance", "coach"].includes(me.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { event_id, member_id, pin, code10 } = (await req.json().catch(() => ({}))) as {
    event_id?: number;
    member_id?: string;
    pin?: string;
    code10?: string;
  };
  const trimmedCode = (code10 || "").trim();
  if (!event_id || (!member_id && !trimmedCode)) {
    return NextResponse.json({ error: "ข้อมูลไม่ครบ (กรุณาเลือกชื่อหรือกรอกรหัส 10 หลัก)" }, { status: 400 });
  }

  const admin = createAdminClient();
  let resolvedMemberId = member_id;
  if (!resolvedMemberId && trimmedCode) {
    const { data: found } = await admin
      .from("profiles")
      .select("id")
      .or(`member_code_10.eq.${trimmedCode},member_code.eq.${trimmedCode}`)
      .maybeSingle();
    if (!found) return NextResponse.json({ error: "ไม่พบรหัสสมาชิกนี้" }, { status: 404 });
    resolvedMemberId = found.id;
  }

  const [{ data: flag }, { data: member }, { data: ms }, { data: ev }] = await Promise.all([
    admin.from("settings").select("value").eq("key", "kiosk_enabled").maybeSingle(),
    admin.from("profiles").select("id, full_name, age_group, checkin_pin, is_goalkeeper").eq("id", resolvedMemberId!).maybeSingle(),
    admin
      .from("memberships")
      .select("end_date")
      .eq("member_id", resolvedMemberId!)
      .eq("status", "active")
      .order("end_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from("events").select("title, billing_mode, member_fee, reg_open_at, reg_close_at, is_cancelled").eq("id", event_id).maybeSingle(),
  ]);

  if (flag?.value === false || flag?.value === "false") {
    return NextResponse.json({ error: "โหมดแท็บเล็ตสนามถูกปิดอยู่" }, { status: 403 });
  }
  if (!member) return NextResponse.json({ error: "ไม่พบสมาชิก" }, { status: 404 });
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

  if (member.checkin_pin && member.checkin_pin !== (pin || "").trim()) {
    return NextResponse.json({ error: "รหัส PIN ไม่ถูกต้อง ❌" }, { status: 401 });
  }

  await admin.from("attendance").upsert(
    { event_id, member_id: member.id, status: "present", checked_by: user.id, checked_at: new Date().toISOString() },
    { onConflict: "event_id,member_id" }
  );

  const hasMonthly = ms?.end_date ? new Date(ms.end_date) >= new Date() : false;
  const isFreeEvent = ev?.billing_mode === "free_club_budget" || ev?.billing_mode === "club_tournament" || !!member.is_goalkeeper;
  const active = hasMonthly || isFreeEvent;
  let payPrompt: { uniqueAmount: number; payload: string; invoiceId: number } | null = null;

  if (!active) {
    const [{ data: pkg }, { data: ppRow }, { data: openInvs }] = await Promise.all([
      admin.from("packages").select("id, price").eq("active", true).order("duration_days", { ascending: true }).limit(1).maybeSingle(),
      admin.from("settings").select("value").eq("key", "promptpay_id").maybeSingle(),
      admin.from("invoices").select("unique_amount").in("status", ["unpaid", "overdue"]),
    ]);
    const feeBase = Number(ev?.member_fee || 0) > 0 ? Number(ev?.member_fee) : Number(pkg?.price ?? 50);
    if (pkg) {
      const used = new Set((openInvs ?? []).map((i) => Number(i.unique_amount)));
      const uniqueAmount = generateUniqueAmount(feeBase, used);
      const { data: inv } = await admin
        .from("invoices")
        .insert({
          member_id: member.id,
          package_id: pkg.id,
          amount: pkg.price,
          unique_amount: uniqueAmount,
          due_date: new Date().toISOString().slice(0, 10),
          notes: "เช็กชื่อแท็บเล็ตสนาม (Kiosk)",
        })
        .select("id")
        .single();
      if (inv) {
        const ppId = String(ppRow?.value ?? "0000000000").replace(/^"|"$/g, "");
        payPrompt = { uniqueAmount, payload: promptpayPayload(ppId, uniqueAmount), invoiceId: inv.id };
      }
    }
  }

  return NextResponse.json({
    ok: true,
    member: { fullName: member.full_name, ageGroup: member.age_group, active },
    payPrompt,
  });
}
