"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateUniqueAmount } from "@/lib/finance/unique-amount";

function str(fd: FormData, key: string) {
  return String(fd.get(key) || "").trim() || null;
}

export async function createMemberAdmin(formData: FormData) {
  const { user } = await requireRole(["owner", "finance"]);
  const fullName = String(formData.get("fullName") || "").trim();
  if (!fullName) throw new Error("กรุณาระบุชื่อ-นามสกุล");

  const rawEmail = str(formData, "email");
  const phone = str(formData, "phone");
  const memberCode = str(formData, "memberCode");
  const isActive = formData.get("isActive") !== "false";

  const admin = createAdminClient();
  const authEmail = rawEmail || `member-${crypto.randomUUID()}@member.klongrian.local`;
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (createErr || !created.user) {
    throw new Error(createErr?.message || "สร้างบัญชีสมาชิกไม่สำเร็จ");
  }

  const newId = created.user.id;
  const { error: profErr } = await admin
    .from("profiles")
    .update({
      full_name: fullName,
      nickname: str(formData, "nickname"),
      member_code: memberCode,
      member_code_10: str(formData, "memberCode10"),
      is_goalkeeper: formData.get("isGoalkeeper") === "on" || formData.get("isGoalkeeper") === "true",
      phone,
      email: rawEmail,
      birth_date: str(formData, "birthDate"),
      age_group: str(formData, "ageGroup"),
      position: str(formData, "position"),
      jersey_number: str(formData, "jerseyNumber"),
      bank_account_name: str(formData, "bankAccountName"),
      parent_name: str(formData, "parentName"),
      emergency_phone: str(formData, "emergencyPhone"),
      medical_note: str(formData, "medicalNote"),
      checkin_pin: str(formData, "checkinPin"),
      address: str(formData, "address"),
      page_name: str(formData, "pageName"),
      line_contact_id: str(formData, "lineContactId"),
      blood_type: str(formData, "bloodType"),
      occupation: str(formData, "occupation"),
      other_notes: str(formData, "otherNotes"),
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("id", newId);

  if (profErr) throw new Error(profErr.message);

  // แพ็กเกจเริ่มต้น (ถ้าเลือก)
  const initialPkgId = Number(formData.get("initialPackageId") || 0);
  const initialAction = String(formData.get("initialPackageAction") || "none");
  if (initialPkgId > 0 && initialAction !== "none") {
    const { data: pkg } = await admin
      .from("packages")
      .select("price, duration_days")
      .eq("id", initialPkgId)
      .single();

    if (pkg) {
      if (initialAction === "activate") {
        const start = new Date();
        const end = new Date(start.getTime() + pkg.duration_days * 86400000);
        await admin.from("memberships").insert({
          member_id: newId,
          package_id: initialPkgId,
          start_date: start.toISOString().slice(0, 10),
          end_date: end.toISOString().slice(0, 10),
          status: "active",
        });
      } else if (initialAction === "invoice") {
        const { data: openInvs } = await admin
          .from("invoices")
          .select("unique_amount")
          .in("status", ["unpaid", "overdue"]);
        const used = new Set((openInvs ?? []).map((i) => Number(i.unique_amount)));
        const uniqueAmount = generateUniqueAmount(Number(pkg.price), used);
        await admin.from("invoices").insert({
          member_id: newId,
          package_id: initialPkgId,
          amount: pkg.price,
          unique_amount: uniqueAmount,
          due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        });
      }
    }
  }

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "create_member",
    entity: "profile",
    entity_id: newId,
    after: { fullName, isActive, ageGroup: str(formData, "ageGroup") },
  });

  revalidatePath("/admin/members");
  redirect(`/admin/members/${newId}`);
}

export async function updateMemberFull(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "finance"]);
  const memberId = String(formData.get("memberId") || "");
  const fullName = String(formData.get("fullName") || "").trim();
  if (!memberId || !fullName) throw new Error("ข้อมูลไม่ครบถ้วน");

  const isActive = formData.get("isActive") === "on" || formData.get("isActive") === "true";

  const { error } = await sb
    .from("profiles")
    .update({
      full_name: fullName,
      nickname: str(formData, "nickname"),
      member_code: str(formData, "memberCode"),
      member_code_10: str(formData, "memberCode10"),
      is_goalkeeper: formData.get("isGoalkeeper") === "on" || formData.get("isGoalkeeper") === "true",
      phone: str(formData, "phone"),
      email: str(formData, "email"),
      birth_date: str(formData, "birthDate"),
      age_group: str(formData, "ageGroup"),
      position: str(formData, "position"),
      jersey_number: str(formData, "jerseyNumber"),
      bank_account_name: str(formData, "bankAccountName"),
      parent_name: str(formData, "parentName"),
      emergency_phone: str(formData, "emergencyPhone"),
      medical_note: str(formData, "medicalNote"),
      checkin_pin: str(formData, "checkinPin"),
      address: str(formData, "address"),
      page_name: str(formData, "pageName"),
      line_contact_id: str(formData, "lineContactId"),
      blood_type: str(formData, "bloodType"),
      occupation: str(formData, "occupation"),
      other_notes: str(formData, "otherNotes"),
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memberId);

  if (error) throw new Error(error.message);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: "update_member",
    entity: "profile",
    entity_id: memberId,
    after: { fullName, isActive, ageGroup: str(formData, "ageGroup") },
  });

  revalidatePath(`/admin/members/${memberId}`);
  revalidatePath("/admin/members");
}

export async function toggleMemberActive(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "finance"]);
  const memberId = String(formData.get("memberId") || "");
  const current = formData.get("current") === "true";
  const next = !current;

  const { error } = await sb
    .from("profiles")
    .update({ is_active: next, updated_at: new Date().toISOString() })
    .eq("id", memberId);
  if (error) throw new Error(error.message);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: next ? "activate_member" : "deactivate_member",
    entity: "profile",
    entity_id: memberId,
    before: { is_active: current },
    after: { is_active: next },
  });

  revalidatePath("/admin/members");
  revalidatePath(`/admin/members/${memberId}`);
}

export async function addMembershipAdmin(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "finance"]);
  const memberId = String(formData.get("memberId") || "");
  const packageId = Number(formData.get("packageId"));
  const startDate = String(formData.get("startDate") || new Date().toISOString().slice(0, 10));
  const endDate = String(formData.get("endDate") || "");
  const status = String(formData.get("status") || "active");

  if (!memberId || !packageId || !endDate) throw new Error("กรุณากรอกข้อมูลแพ็กเกจให้ครบ");

  const { error } = await sb.from("memberships").insert({
    member_id: memberId,
    package_id: packageId,
    start_date: startDate,
    end_date: endDate,
    status,
  });
  if (error) throw new Error(error.message);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: "add_membership_manual",
    entity: "membership",
    entity_id: memberId,
    after: { packageId, startDate, endDate, status },
  });

  revalidatePath(`/admin/members/${memberId}`);
}

export async function updateMembershipStatus(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "finance"]);
  const membershipId = Number(formData.get("membershipId"));
  const memberId = String(formData.get("memberId") || "");
  const status = String(formData.get("status") || "active");
  const endDate = str(formData, "endDate");

  const patch: Record<string, unknown> = { status };
  if (endDate) patch.end_date = endDate;

  const { error } = await sb.from("memberships").update(patch).eq("id", membershipId);
  if (error) throw new Error(error.message);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: "update_membership",
    entity: "membership",
    entity_id: String(membershipId),
    after: patch,
  });

  revalidatePath(`/admin/members/${memberId}`);
}

export async function updateMemberRole(formData: FormData) {
  const { sb, user, profile } = await requireRole(["owner"]);
  if (profile.role !== "owner") throw new Error("forbidden: owner only");
  const memberId = String(formData.get("memberId") || "");
  const role = String(formData.get("role") || "member");

  const { error } = await sb.from("profiles").update({ role }).eq("id", memberId);
  if (error) throw new Error(error.message);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: "change_role",
    entity: "profile",
    entity_id: memberId,
    after: { role },
  });
  revalidatePath(`/admin/members/${memberId}`);
  revalidatePath("/admin/members");
}

export async function createInvoiceForMember(formData: FormData) {
  const { sb } = await requireRole(["owner", "finance"]);
  const memberId = String(formData.get("memberId") || "");
  const packageId = Number(formData.get("packageId"));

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
    due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/members/${memberId}`);
}
