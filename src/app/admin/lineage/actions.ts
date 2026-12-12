"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";

export async function assignMentor(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "finance", "coach"]);
  const memberId = String(formData.get("memberId") || "");
  const mentorId = String(formData.get("mentorId") || "").trim() || null;

  if (!memberId) throw new Error("ไม่พบรหัสสมาชิก");
  if (mentorId === memberId) throw new Error("ไม่สามารถตั้งตัวเองเป็นพี่รหัสได้");

  const { error } = await sb
    .from("profiles")
    .update({ mentor_id: mentorId, updated_at: new Date().toISOString() })
    .eq("id", memberId);

  if (error) throw new Error(error.message);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: "assign_mentor",
    entity: "profile",
    entity_id: memberId,
    after: { mentor_id: mentorId },
  });

  revalidatePath("/admin/lineage");
  revalidatePath(`/admin/members/${memberId}`);
  revalidatePath("/member/profile");
}
