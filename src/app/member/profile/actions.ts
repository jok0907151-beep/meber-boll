"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";

export async function updateProfile(formData: FormData) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const activeId = await getActiveMemberId(user.id);
  const { error } = await sb
    .from("profiles")
    .update({
      full_name: String(formData.get("fullName") || "").trim(),
      phone: String(formData.get("phone") || "").trim() || null,
      bank_account_name: String(formData.get("bankAccountName") || "").trim() || null,
      birth_date: String(formData.get("birthDate") || "").trim() || null,
      age_group: String(formData.get("ageGroup") || "").trim() || null,
      parent_name: String(formData.get("parentName") || "").trim() || null,
      jersey_number: String(formData.get("jerseyNumber") || "").trim() || null,
      checkin_pin: String(formData.get("checkinPin") || "").trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", activeId);

  if (error) throw new Error(error.message);
  revalidatePath("/member/profile");
  revalidatePath("/member");
}

export async function logout() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/login");
}
