"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";

export async function submitCashClose(input: {
  walletId: number;
  closeDate: string;
  actualCash: number;
  note: string;
}) {
  const { sb } = await requireStaff();
  const { error } = await sb.rpc("close_daily_cash", {
    w_id: input.walletId,
    c_date: input.closeDate,
    actual: input.actualCash,
    c_note: input.note || null,
  });
  if (error) {
    if (error.code === "23505") throw new Error("กระเป๋าเงินนี้ปิดยอดของวันที่เลือกไปแล้ว");
    throw new Error(error.message);
  }
  revalidatePath("/admin/finance/cash-close");
}
