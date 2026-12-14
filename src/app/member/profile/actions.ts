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
  const { data: flag } = await sb.from("settings").select("value").eq("key", "allow_member_change_reg_code").maybeSingle();
  const canEditCode = flag?.value !== false && flag?.value !== "false";

  const codeUpdate = canEditCode
    ? {
        member_code_10: String(formData.get("memberCode10") || "").trim() || null,
        checkin_pin: String(formData.get("checkinPin") || "").trim() || null,
      }
    : {};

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
      address: String(formData.get("address") || "").trim() || null,
      page_name: String(formData.get("pageName") || "").trim() || null,
      line_contact_id: String(formData.get("lineContactId") || "").trim() || null,
      blood_type: String(formData.get("bloodType") || "").trim() || null,
      occupation: String(formData.get("occupation") || "").trim() || null,
      other_notes: String(formData.get("otherNotes") || "").trim() || null,
      updated_at: new Date().toISOString(),
      ...codeUpdate,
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
