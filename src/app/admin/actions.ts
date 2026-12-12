"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyMember } from "@/lib/line/notify";
import { buildPaymentApprovedFlex, buildPaymentRejectedFlex } from "@/lib/line/templates";

export async function approve(id: number) {
  const sb = await createClient();
  const { error } = await sb.rpc("approve_payment", { p_id: id });
  if (error) throw new Error(error.message);

  try {
    const admin = createAdminClient();
    const { data: pay } = await admin
      .from("payments")
      .select("amount, invoice_id, invoices(member_id, packages(name))")
      .eq("id", id)
      .single();
    const inv = pay?.invoices as unknown as { member_id?: string; packages?: { name?: string } | null } | null;
    if (inv?.member_id) {
      const { data: ms } = await admin
        .from("memberships")
        .select("end_date")
        .eq("member_id", inv.member_id)
        .order("end_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      await notifyMember(inv.member_id, "slip_approved", `slip_approved:${id}`, [
        buildPaymentApprovedFlex(
          pay!.invoice_id,
          Number(pay!.amount),
          inv.packages?.name ?? "สมาชิก",
          ms?.end_date ?? "-"
        ),
      ]);
    }
  } catch {
    /* non-fatal */
  }
  revalidatePath("/admin");
}

export async function reject(id: number, reason: string) {
  const sb = await createClient();
  const { error } = await sb.rpc("reject_payment", { p_id: id, reason });
  if (error) throw new Error(error.message);

  try {
    const admin = createAdminClient();
    const { data: pay } = await admin
      .from("payments")
      .select("invoice_id, invoices(member_id)")
      .eq("id", id)
      .single();
    const inv = pay?.invoices as unknown as { member_id?: string } | null;
    if (inv?.member_id) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://klongrian-fc.vercel.app";
      await notifyMember(inv.member_id, "slip_rejected", `slip_rejected:${id}`, [
        buildPaymentRejectedFlex(pay!.invoice_id, reason, `${appUrl}/member/pay/${pay!.invoice_id}`),
      ]);
    }
  } catch {
    /* non-fatal */
  }
  revalidatePath("/admin");
}

export async function recordCash(formData: FormData) {
  const sb = await createClient();
  const { error } = await sb.rpc("record_cash", { inv_id: Number(formData.get("invoice")) });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}
