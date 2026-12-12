"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";

export async function createPayable(formData: FormData) {
  const { sb, user } = await requireStaff();
  const vendorName = String(formData.get("vendorName") || "").trim();
  const categoryId = Number(formData.get("categoryId"));
  const amount = Number(formData.get("amount"));
  const dueDate = String(formData.get("dueDate") || "");
  const note = String(formData.get("note") || "").trim() || null;

  if (!vendorName || amount <= 0 || !dueDate) throw new Error("กรุณากรอกข้อมูลเจ้าหนี้ให้ครบ");

  const { error } = await sb.from("payables").insert({
    vendor_name: vendorName,
    category_id: categoryId,
    amount,
    due_date: dueDate,
    note,
    created_by: user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/payables");
}

export async function markPayablePaid(formData: FormData) {
  const { sb } = await requireStaff();
  const payableId = Number(formData.get("payableId"));
  const walletId = Number(formData.get("walletId"));

  const { error } = await sb.rpc("pay_payable", {
    p_id: payableId,
    w_id: walletId,
    r_url: null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/payables");
  revalidatePath("/admin/finance");
}

export async function voidPayable(formData: FormData) {
  const { sb } = await requireStaff();
  const id = Number(formData.get("id"));
  const { error } = await sb.from("payables").update({ status: "void" }).eq("id", id).eq("status", "unpaid");
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/payables");
}
