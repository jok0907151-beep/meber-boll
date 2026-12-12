import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateUniqueAmount } from "@/lib/finance/unique-amount";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sb = createAdminClient();
  const { data: overdueMarked } = await sb.rpc("mark_overdue_invoices");

  // คำนวณ billing_month ตาม Asia/Bangkok (UTC+7)
  const bangkokNow = new Date(Date.now() + 7 * 3600 * 1000);
  const billingMonth = bangkokNow.toISOString().slice(0, 7);
  const dueDate = `${billingMonth}-07`;

  const [{ data: activeMemberships }, { data: existingThisMonth }, { data: openInvoices }] =
    await Promise.all([
      sb
        .from("memberships")
        .select("member_id, package_id, packages!inner(price, duration_days)")
        .eq("status", "active")
        .eq("packages.duration_days", 30),
      sb.from("invoices").select("member_id").eq("billing_month", billingMonth).neq("status", "void"),
      sb.from("invoices").select("unique_amount").in("status", ["unpaid", "overdue"]),
    ]);

  const billedSet = new Set((existingThisMonth ?? []).map((i) => i.member_id));
  const usedAmounts = new Set((openInvoices ?? []).map((i) => Number(i.unique_amount)));

  let created = 0;
  let skipped = 0;
  const seenMembers = new Set<string>();

  for (const ms of activeMemberships ?? []) {
    if (!ms.member_id || seenMembers.has(ms.member_id)) continue;
    seenMembers.add(ms.member_id);

    if (billedSet.has(ms.member_id)) {
      skipped++;
      continue;
    }

    const pkg = ms.packages as unknown as { price: number };
    const uniqueAmount = generateUniqueAmount(Number(pkg.price), usedAmounts);
    const { error } = await sb.from("invoices").insert({
      member_id: ms.member_id,
      package_id: ms.package_id,
      amount: pkg.price,
      unique_amount: uniqueAmount,
      due_date: dueDate,
      billing_month: billingMonth,
    });
    if (!error) created++;
    else skipped++;
  }

  await sb.from("audit_logs").insert({
    actor_id: null,
    action: "cron_monthly_invoices",
    entity: "invoice",
    entity_id: billingMonth,
    after: { created, skipped, overdue_marked: overdueMarked ?? 0 },
  });

  return NextResponse.json({ ok: true, billingMonth, created, skipped, overdueMarked: overdueMarked ?? 0 });
}
