"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";
import { generateUniqueAmount } from "@/lib/finance/unique-amount";

export async function createManualInvoice(formData: FormData) {
  const { sb } = await requireStaff();
  const memberId = String(formData.get("memberId") || "");
  const packageId = Number(formData.get("packageId"));
  const dueDate = String(formData.get("dueDate") || "");
  const notes = String(formData.get("notes") || "").trim() || null;

  const [{ data: pkg }, { data: openInvoices }] = await Promise.all([
    sb.from("packages").select("price").eq("id", packageId).single(),
    sb.from("invoices").select("unique_amount").in("status", ["unpaid", "overdue"]),
  ]);
  if (!pkg) throw new Error("ไม่พบแพ็กเกจ");

  const used = new Set((openInvoices ?? []).map((i) => Number(i.unique_amount)));
  const uniqueAmount = generateUniqueAmount(Number(pkg.price), used);

  const { error } = await sb.from("invoices").insert({
    member_id: memberId,
    package_id: packageId,
    amount: pkg.price,
    unique_amount: uniqueAmount,
    due_date: dueDate || null,
    notes,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/invoices");
}

export async function voidInvoice(formData: FormData) {
  const { sb } = await requireStaff();
  const id = Number(formData.get("id"));
  const { error } = await sb
    .from("invoices")
    .update({ status: "void" })
    .eq("id", id)
    .in("status", ["unpaid", "overdue"]);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/invoices");
}

export async function runMarkOverdue() {
  const { sb } = await requireStaff();
  const { error } = await sb.rpc("mark_overdue_invoices");
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/invoices");
}
