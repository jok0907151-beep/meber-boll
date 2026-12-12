"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";

async function pushToGdriveWebhook(
  sb: ReturnType<typeof createAdminClient>,
  media: { id: number; title: string; media_type: string; storage_path: string | null }
) {
  const { data: rows } = await sb
    .from("settings")
    .select("key, value")
    .in("key", ["gdrive_sync_enabled", "gdrive_folder_id", "gdrive_webhook_url"]);
  const map = new Map((rows ?? []).map((r) => [r.key, r.value]));

  const enabled = map.get("gdrive_sync_enabled") === true || map.get("gdrive_sync_enabled") === "true";
  const webhookUrl = String(map.get("gdrive_webhook_url") ?? "").replace(/^"|"$/g, "").trim();
  const folderId = String(map.get("gdrive_folder_id") ?? "").replace(/^"|"$/g, "").trim();

  if (!enabled || !webhookUrl || !media.storage_path) return null;

  const { data: pub } = sb.storage.from("activity-media").getPublicUrl(media.storage_path);
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      folderId,
      title: media.title,
      mediaType: media.media_type,
      fileUrl: pub.publicUrl,
    }),
  }).catch(() => null);

  if (!res?.ok) return null;
  const json = (await res.json().catch(() => ({}))) as { fileId?: string; url?: string };
  if (json.url || json.fileId) {
    await sb
      .from("activity_media")
      .update({ gdrive_file_id: json.fileId ?? null, gdrive_url: json.url ?? null })
      .eq("id", media.id);
    return json;
  }
  return null;
}

export async function saveMediaRecord(input: {
  title: string;
  mediaType: "photo" | "video";
  eventId: number | null;
  ageGroup: string | null;
  storagePath: string | null;
  gdriveUrl: string | null;
  fileSizeBytes: number;
}) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const { data, error } = await sb
    .from("activity_media")
    .insert({
      title: input.title,
      media_type: input.mediaType,
      event_id: input.eventId,
      age_group: input.ageGroup,
      storage_path: input.storagePath,
      gdrive_url: input.gdriveUrl,
      file_size_bytes: input.fileSizeBytes,
      uploaded_by: user.id,
    })
    .select("id, title, media_type, storage_path")
    .single();

  if (error) throw new Error(error.message);

  if (data?.storage_path && !input.gdriveUrl) {
    await pushToGdriveWebhook(createAdminClient(), data).catch(() => {});
  }

  revalidatePath("/admin/media");
  revalidatePath("/member/gallery");
}

export async function syncMediaToGdrive(formData: FormData) {
  await requireRole(["owner", "coach"]);
  const id = Number(formData.get("id"));
  const admin = createAdminClient();
  const { data: media } = await admin
    .from("activity_media")
    .select("id, title, media_type, storage_path")
    .eq("id", id)
    .single();
  if (!media) throw new Error("ไม่พบไฟล์");

  const res = await pushToGdriveWebhook(admin, media);
  if (!res) throw new Error("ยังไม่ได้ตั้งค่า Google Drive Webhook หรือส่งไม่สำเร็จ");
  revalidatePath("/admin/media");
}

export async function freeWebStorage(formData: FormData) {
  const { sb } = await requireRole(["owner", "coach"]);
  const id = Number(formData.get("id"));
  const { data: media } = await sb
    .from("activity_media")
    .select("storage_path, gdrive_url")
    .eq("id", id)
    .single();

  if (!media?.gdrive_url) throw new Error("ต้องมีลิงก์ Google Drive ก่อนลบไฟล์บนเว็บ");
  if (media.storage_path) {
    await sb.storage.from("activity-media").remove([media.storage_path]);
  }
  await sb.from("activity_media").update({ storage_path: null, file_size_bytes: 0 }).eq("id", id);
  revalidatePath("/admin/media");
  revalidatePath("/member/gallery");
}

export async function deleteMedia(formData: FormData) {
  const { sb } = await requireRole(["owner", "coach"]);
  const id = Number(formData.get("id"));
  const { data: media } = await sb.from("activity_media").select("storage_path").eq("id", id).single();
  if (media?.storage_path) {
    await sb.storage.from("activity-media").remove([media.storage_path]);
  }
  await sb.from("activity_media").delete().eq("id", id);
  revalidatePath("/admin/media");
  revalidatePath("/member/gallery");
}
