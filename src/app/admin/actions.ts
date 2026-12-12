"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function approve(id: number) {
  const sb = await createClient();
  const { error } = await sb.rpc("approve_payment", { p_id: id });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function reject(id: number, reason: string) {
  const sb = await createClient();
  const { error } = await sb.rpc("reject_payment", { p_id: id, reason });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function recordCash(formData: FormData) {
  const sb = await createClient();
  const { error } = await sb.rpc("record_cash", { inv_id: Number(formData.get("invoice")) });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}
