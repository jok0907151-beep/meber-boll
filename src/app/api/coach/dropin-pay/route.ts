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

  const { member_id, event_id, method, invoice_id } = (await req.json().catch(() => ({}))) as {
    member_id?: string;
    event_id?: number;
    method?: "cash" | "promptpay" | "confirm_qr";
    invoice_id?: number;
  };
  if (!member_id || !method) {
    return NextResponse.json({ error: "missing member_id or method" }, { status: 400 });
  }

  const admin = createAdminClient();
  const [{ data: flag }, { data: pkg }, { data: ppRow }, { data: openInvs }] = await Promise.all([
    admin.from("settings").select("value").eq("key", "coach_field_pay_enabled").maybeSingle(),
    admin.from("packages").select("id, name, price, duration_days").eq("active", true).order("duration_days", { ascending: true }).limit(1).single(),
    admin.from("settings").select("value").eq("key", "promptpay_id").maybeSingle(),
    admin.from("invoices").select("unique_amount").in("status", ["unpaid", "overdue"]),
  ]);

  if (flag?.value === false || flag?.value === "false") {
    return NextResponse.json({ error: "โหมดเก็บเงินหน้าสนามถูกปิดอยู่" }, { status: 403 });
  }
  if (!pkg) return NextResponse.json({ error: "ไม่พบแพ็กเกจรายครั้ง" }, { status: 404 });

  if (method === "promptpay") {
    const used = new Set((openInvs ?? []).map((i) => Number(i.unique_amount)));
    const uniqueAmount = generateUniqueAmount(Number(pkg.price), used);
    const { data: inv, error } = await admin
      .from("invoices")
      .insert({
        member_id,
        package_id: pkg.id,
        amount: pkg.price,
        unique_amount: uniqueAmount,
        due_date: new Date().toISOString().slice(0, 10),
        notes: "เก็บเงินหน้าสนาม (QR)",
      })
      .select("id")
      .single();
    if (error || !inv) return NextResponse.json({ error: error?.message || "สร้างบิลไม่สำเร็จ" }, { status: 400 });
    const ppId = String(ppRow?.value ?? "0000000000").replace(/^"|"$/g, "");
    return NextResponse.json({
      ok: true,
      invoiceId: inv.id,
      uniqueAmount,
      packageName: pkg.name,
      payload: promptpayPayload(ppId, uniqueAmount),
    });
  }

  // cash หรือ confirm_qr (ยืนยันรับโอนหน้าสนาม)
  let targetInvId = invoice_id;
  let payAmount = Number(pkg.price);

  if (!targetInvId) {
    const { data: inv, error } = await admin
      .from("invoices")
      .insert({
        member_id,
        package_id: pkg.id,
        amount: pkg.price,
        unique_amount: pkg.price,
        due_date: new Date().toISOString().slice(0, 10),
        notes: "เก็บเงินสดหน้าสนาม",
      })
      .select("id")
      .single();
    if (error || !inv) return NextResponse.json({ error: error?.message || "สร้างบิลไม่สำเร็จ" }, { status: 400 });
    targetInvId = inv.id;
  } else {
    const { data: existingInv } = await admin.from("invoices").select("unique_amount").eq("id", targetInvId).single();
    if (existingInv) payAmount = Number(existingInv.unique_amount);
  }

  const payMethod = method === "cash" ? "cash" : "slip";
  const { data: payRow, error: payErr } = await admin
    .from("payments")
    .insert({
      invoice_id: targetInvId,
      method: payMethod,
      amount: payAmount,
      match_score: 100,
      status: "approved",
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (payErr || !payRow) return NextResponse.json({ error: payErr?.message || "บันทึกชำระเงินไม่สำเร็จ" }, { status: 400 });

  await admin.from("invoices").update({ status: "paid" }).eq("id", targetInvId);

  const start = new Date();
  const end = new Date(start.getTime() + pkg.duration_days * 86400000);
  await admin.from("memberships").insert({
    member_id,
    package_id: pkg.id,
    start_date: start.toISOString().slice(0, 10),
    end_date: end.toISOString().slice(0, 10),
    status: "active",
  });

  const walletType = method === "cash" ? "cash" : "bank";
  const [{ data: wallet }, { data: cat }] = await Promise.all([
    admin.from("wallets").select("id").eq("type", walletType).order("id").limit(1).single(),
    admin.from("categories").select("id").eq("name", "ค่าสมาชิก").limit(1).maybeSingle(),
  ]);
  if (wallet) {
    await admin.from("transactions").insert({
      wallet_id: wallet.id,
      type: "income",
      category_id: cat?.id ?? null,
      amount: payAmount,
      ref_payment_id: payRow.id,
      note: `เก็บหน้าสนาม (${method === "cash" ? "เงินสด" : "PromptPay"}) บิล #${targetInvId}`,
      created_by: user.id,
    });
  }

  if (event_id) {
    await admin.from("attendance").upsert(
      { event_id, member_id, status: "present", checked_by: user.id, checked_at: new Date().toISOString() },
      { onConflict: "event_id,member_id" }
    );
  }

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "field_collect",
    entity: "payment",
    entity_id: String(payRow.id),
    after: { method, amount: payAmount, member_id },
  });

  return NextResponse.json({ ok: true, amount: payAmount });
}
