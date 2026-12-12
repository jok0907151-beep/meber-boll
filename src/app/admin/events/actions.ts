"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";

export async function createEvent(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "training");
  const startAt = String(formData.get("startAt") || "");
  const location = String(formData.get("location") || "สนามคลองเรียน 2").trim();
  const ageGroup = String(formData.get("ageGroup") || "").trim() || null;
  const description = String(formData.get("description") || "").trim() || null;

  if (!title || !startAt) throw new Error("กรุณากรอกชื่องานและเวลา");

  const { error } = await sb.from("events").insert({
    title,
    type,
    start_at: new Date(startAt).toISOString(),
    location,
    age_group: ageGroup,
    description,
    created_by: user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/events");
  revalidatePath("/member/schedule");
}

export async function deleteEvent(formData: FormData) {
  const { sb } = await requireRole(["owner", "coach"]);
  const id = Number(formData.get("id"));
  const { error } = await sb.from("events").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/events");
  revalidatePath("/member/schedule");
}
