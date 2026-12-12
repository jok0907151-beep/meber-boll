import { createAdminClient } from "@/lib/supabase/admin";
import { parseBankNotification } from "./bank-parser";
import { pushMessage } from "./client";
import { notifyMember } from "./notify";
import { buildPaymentApprovedFlex } from "./templates";

export async function processBankNotification(rawText: string, sourceId: string) {
  const sb = createAdminClient();
  const { data: flag } = await sb.from("settings").select("value").eq("key", "auto_match_enabled").maybeSingle();
  const enabled = flag?.value === true || flag?.value === "true";
  if (!enabled) {
    return { status: "disabled" as const };
  }

  const parsed = parseBankNotification(rawText);
  if (!parsed) return { status: "ignored" as const };

  const { data: bankIn, error: insErr } = await sb
    .from("bank_incoming")
    .insert({
      raw_text: rawText,
      amount: parsed.amount,
      transferred_at: new Date().toISOString(),
      sender_name: parsed.senderName,
      bank_code: parsed.bankCode,
      source_user_id: sourceId,
      parse_status: "pending",
    })
    .select("id")
    .single();

  if (insErr || !bankIn) return { status: "error" as const };

  const fourteenDaysAgo = new Date(Date.now() - 14 * 86400 * 1000).toISOString();
  const { data: candidates } = await sb
    .from("invoices")
    .select("id, member_id, unique_amount, packages(name)")
    .in("status", ["unpaid", "overdue"])
    .eq("unique_amount", parsed.amount)
    .gte("created_at", fourteenDaysAgo);

  if (candidates && candidates.length === 1) {
    const inv = candidates[0];
    const { error: rpcErr } = await sb.rpc("auto_approve_invoice", {
      inv_id: inv.id,
      bank_in_id: bankIn.id,
      p_amount: parsed.amount,
      p_ref: parsed.refNo,
    });
    if (!rpcErr) {
      const { data: ms } = await sb
        .from("memberships")
        .select("end_date")
        .eq("member_id", inv.member_id)
        .order("end_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      const pkgName = (inv.packages as { name?: string } | null)?.name ?? "สมาชิก";
      await notifyMember(inv.member_id, "auto_approved", `auto_approved:${inv.id}`, [
        buildPaymentApprovedFlex(inv.id, parsed.amount, pkgName, ms?.end_date ?? "-"),
      ]);
      return { status: "matched" as const, invoiceId: inv.id };
    }
  }

  const parseStatus = candidates && candidates.length >= 2 ? "ambiguous" : "unmatched";
  await sb.from("bank_incoming").update({ parse_status: parseStatus }).eq("id", bankIn.id);

  const notifyTo = process.env.LINE_ADMIN_NOTIFY_TO;
  if (notifyTo) {
    try {
      await pushMessage(notifyTo, [
        {
          type: "text",
          text: `⚠️ พบยอดเงินเข้า ฿${parsed.amount.toFixed(2)} (${parseStatus}) กรุณาตรวจสอบในหลังบ้าน /admin/bank-incoming`,
        },
      ]);
    } catch {
      /* non-fatal */
    }
  }
  return { status: parseStatus };
}
