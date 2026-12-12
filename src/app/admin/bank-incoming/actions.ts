"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyMember } from "@/lib/line/notify";
import { buildPaymentApprovedFlex } from "@/lib/line/templates";

export async function matchBankIncoming(formData: FormData) {
  await requireStaff();
  const bankInId = Number(formData.get("bankInId"));
  const invoiceId = Number(formData.get("invoiceId"));

  const admin = createAdminClient();
  const [{ data: bi }, { data: inv }] = await Promise.all([
    admin.from("bank_incoming").select("amount").eq("id", bankInId).single(),
    admin.from("invoices").select("id, member_id, packages(name)").eq("id", invoiceId).single(),
  ]);
  if (!bi || !inv) throw new Error("ไม่พบข้อมูลยอดเงินเข้าหรือบิล");

  const { error } = await admin.rpc("auto_approve_invoice", {
    inv_id: invoiceId,
    bank_in_id: bankInId,
    p_amount: Number(bi.amount),
    p_ref: `MANUAL-BI-${bankInId}`,
  });
  if (error) throw new Error(error.message);

  const { data: ms } = await admin
    .from("memberships")
    .select("end_date")
    .eq("member_id", inv.member_id)
    .order("end_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  const pkgName = (inv.packages as { name?: string } | null)?.name ?? "สมาชิก";
  await notifyMember(inv.member_id, "auto_approved", `manual_bi:${bankInId}`, [
    buildPaymentApprovedFlex(inv.id, Number(bi.amount), pkgName, ms?.end_date ?? "-"),
  ]).catch(() => {});

  revalidatePath("/admin/bank-incoming");
}

export async function dismissBankIncoming(formData: FormData) {
  const { sb, user } = await requireStaff();
  const bankInId = Number(formData.get("bankInId"));
  const { error } = await sb
    .from("bank_incoming")
    .update({ parse_status: "dismissed" })
    .eq("id", bankInId);
  if (error) throw new Error(error.message);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: "dismiss_bank_incoming",
    entity: "bank_incoming",
    entity_id: String(bankInId),
  });
  revalidatePath("/admin/bank-incoming");
}
