"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";
import { generateUniqueAmount } from "@/lib/finance/unique-amount";

export async function updateMemberAdmin(formData: FormData) {
  const { sb } = await requireRole(["owner", "finance"]);
  const memberId = String(formData.get("memberId") || "");
  const ageGroup = String(formData.get("ageGroup") || "").trim() || null;
  const jerseyNumber = String(formData.get("jerseyNumber") || "").trim() || null;

  const { error } = await sb
    .from("profiles")
    .update({ age_group: ageGroup, jersey_number: jerseyNumber })
    .eq("id", memberId);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/members/${memberId}`);
  revalidatePath("/admin/members");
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
