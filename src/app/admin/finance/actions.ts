"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";

export async function createWallet(formData: FormData) {
  const { sb } = await requireStaff();
  const name = String(formData.get("name") || "").trim();
  const type = String(formData.get("type") || "bank");
  const accountNumber = String(formData.get("accountNumber") || "").trim() || null;
  if (!name) throw new Error("กรุณาระบุชื่อกระเป๋าเงิน");

  const { error } = await sb.from("wallets").insert({ name, type, account_number: accountNumber });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance");
}

export async function toggleWalletActive(id: number, active: boolean) {
  const { sb } = await requireStaff();
  const { error } = await sb.from("wallets").update({ active: !active }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance");
}

export async function transferBetweenWallets(input: {
  fromId: number;
  toId: number;
  amount: number;
  note: string;
  occurredAt: string;
}) {
  const { sb } = await requireStaff();
  if (input.fromId === input.toId) throw new Error("กระเป๋าต้นทางและปลายทางต้องไม่ซ้ำกัน");
  if (input.amount <= 0) throw new Error("จำนวนเงินต้องมากกว่า 0");

  const { error } = await sb.rpc("transfer_wallet", {
    from_id: input.fromId,
    to_id: input.toId,
    amt: input.amount,
    tx_note: input.note || "โอนเงินระหว่างกระเป๋า",
    tx_date: input.occurredAt,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance");
  revalidatePath("/admin/finance/transactions");
}

export async function createTransaction(input: {
  walletId: number;
  type: "income" | "expense";
  categoryId: number;
  amount: number;
  note: string;
  receiptUrl: string | null;
  occurredAt: string;
}) {
  const { sb } = await requireStaff();
  if (input.amount <= 0) throw new Error("จำนวนเงินต้องมากกว่า 0");

  const { error } = await sb.rpc("create_transaction", {
    w_id: input.walletId,
    tx_type: input.type,
    cat_id: input.categoryId,
    amt: input.amount,
    tx_note: input.note,
    r_url: input.receiptUrl,
    tx_date: input.occurredAt,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance");
  revalidatePath("/admin/finance/transactions");
}

export async function voidTransaction(txId: number, reason: string) {
  const { sb } = await requireStaff();
  if (!reason.trim()) throw new Error("กรุณาระบุเหตุผลในการยกเลิก");

  const { error } = await sb.rpc("void_transaction", {
    tx_id: txId,
    reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance");
  revalidatePath("/admin/finance/transactions");
}
