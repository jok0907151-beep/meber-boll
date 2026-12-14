"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function saveSettings(formData: FormData) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (!me || me.role !== "owner") throw new Error("forbidden: owner only");

  const promptpayId = String(formData.get("promptpayId") || "").trim();
  const autoMatch = formData.get("autoMatchEnabled") === "on";
  const coachFieldPay = formData.get("coachFieldPayEnabled") === "on";
  const kioskEnabled = formData.get("kioskEnabled") === "on";
  const selfCheckinEnabled = formData.get("selfCheckinEnabled") === "on";
  const allowMemberChangeRegCode = formData.get("allowMemberChangeRegCode") === "on";
  const requireMemberConfirm = formData.get("requireMemberConfirm") === "on";
  const dynamicQrEnabled = formData.get("dynamicQrEnabled") === "on";
  const geofenceEnabled = formData.get("geofenceEnabled") === "on";
  const fieldLat = String(formData.get("fieldLat") || "7.0086").trim();
  const fieldLng = String(formData.get("fieldLng") || "100.4747").trim();
  const fieldRadiusM = String(formData.get("fieldRadiusM") || "250").trim();
  const gdriveSyncEnabled = formData.get("gdriveSyncEnabled") === "on";
  const gdriveFolderId = String(formData.get("gdriveFolderId") || "").trim();
  const gdriveWebhookUrl = String(formData.get("gdriveWebhookUrl") || "").trim();
  const rawSources = String(formData.get("bankFeedSources") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const ageGroups = String(formData.get("ageGroups") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  await Promise.all([
    sb.from("settings").upsert({ key: "promptpay_id", value: promptpayId }),
    sb.from("settings").upsert({ key: "auto_match_enabled", value: autoMatch }),
    sb.from("settings").upsert({ key: "coach_field_pay_enabled", value: coachFieldPay }),
    sb.from("settings").upsert({ key: "kiosk_enabled", value: kioskEnabled }),
    sb.from("settings").upsert({ key: "self_checkin_enabled", value: selfCheckinEnabled }),
    sb.from("settings").upsert({ key: "allow_member_change_reg_code", value: allowMemberChangeRegCode }),
    sb.from("settings").upsert({ key: "require_member_confirm_manual", value: requireMemberConfirm }),
    sb.from("settings").upsert({ key: "dynamic_qr_enabled", value: dynamicQrEnabled }),
    sb.from("settings").upsert({ key: "geofence_enabled", value: geofenceEnabled }),
    sb.from("settings").upsert({ key: "field_lat", value: fieldLat }),
    sb.from("settings").upsert({ key: "field_lng", value: fieldLng }),
    sb.from("settings").upsert({ key: "field_radius_m", value: fieldRadiusM }),
    sb.from("settings").upsert({ key: "gdrive_sync_enabled", value: gdriveSyncEnabled }),
    sb.from("settings").upsert({ key: "gdrive_folder_id", value: gdriveFolderId }),
    sb.from("settings").upsert({ key: "gdrive_webhook_url", value: gdriveWebhookUrl }),
    sb.from("settings").upsert({ key: "line_bank_feed_sources", value: rawSources }),
    ...(ageGroups.length > 0 ? [sb.from("settings").upsert({ key: "age_groups", value: ageGroups })] : []),
  ]);

  await sb.from("audit_logs").insert({
    actor_id: user.id,
    action: "update_settings",
    entity: "settings",
    entity_id: "global",
    after: { promptpayId, autoMatch, coachFieldPay, kioskEnabled, selfCheckinEnabled, bankFeedSources: rawSources, ageGroups },
  });

  revalidatePath("/admin/settings");
}
