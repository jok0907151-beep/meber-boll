"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";

export async function createPackage(formData: FormData) {
  const { sb } = await requireStaff();
  const name = String(formData.get("name") || "").trim();
  const price = Number(formData.get("price"));
  const durationDays = Number(formData.get("durationDays"));
  if (!name || price < 0 || durationDays <= 0) throw new Error("ข้อมูลแพ็กเกจไม่ถูกต้อง");

  const { error } = await sb.from("packages").insert({
    name,
    price,
    duration_days: durationDays,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/packages");
}

export async function togglePackageActive(formData: FormData) {
  const { sb } = await requireStaff();
  const id = Number(formData.get("id"));
  const active = formData.get("active") === "true";
  const { error } = await sb.from("packages").update({ active: !active }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/packages");
}
