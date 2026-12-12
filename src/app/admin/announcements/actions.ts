"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push/web-push";

export async function createAnnouncement(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();
  const targetGroup = String(formData.get("targetGroup") || "all");
  const pinned = formData.get("pinned") === "on";
  const sendPush = formData.get("sendPush") === "on";

  if (!title || !body) throw new Error("กรุณากรอกหัวข้อและเนื้อหา");

  const { error } = await sb.from("announcements").insert({
    title,
    body,
    target_group: targetGroup,
    pinned,
    created_by: user.id,
  });
  if (error) throw new Error(error.message);

  if (sendPush) {
    const admin = createAdminClient();
    let q = admin.from("profiles").select("id");
    if (targetGroup !== "all") q = q.eq("age_group", targetGroup);
    const { data: users } = await q;
    const ids = (users ?? []).map((u) => u.id);
    await sendPushToUsers(ids, { title: `📢 ${title}`, body, url: "/member/announcements" }).catch(() => {});
  }

  revalidatePath("/admin/announcements");
  revalidatePath("/member/announcements");
}

export async function deleteAnnouncement(formData: FormData) {
  const { sb } = await requireRole(["owner", "coach"]);
  const id = Number(formData.get("id"));
  await sb.from("announcements").delete().eq("id", id);
  revalidatePath("/admin/announcements");
  revalidatePath("/member/announcements");
}
