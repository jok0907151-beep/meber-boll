"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";

export async function createCategory(formData: FormData) {
  const { sb } = await requireStaff();
  const name = String(formData.get("name") || "").trim();
  const type = String(formData.get("type") || "expense");
  if (!name) throw new Error("กรุณากรอกชื่อหมวดหมู่");

  const { error } = await sb.from("categories").insert({ name, type });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/categories");
}

export async function toggleCategoryActive(formData: FormData) {
  const { sb } = await requireStaff();
  const id = Number(formData.get("id"));
  const active = formData.get("active") === "true";
  const { error } = await sb.from("categories").update({ active: !active }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/finance/categories");
}
