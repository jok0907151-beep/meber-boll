import { createAdminClient } from "@/lib/supabase/admin";
import { multicastMessage, pushMessage, type LineMessage } from "./client";

export async function notifyMember(
  memberId: string,
  type: string,
  refKey: string,
  messages: LineMessage[]
) {
  const sb = createAdminClient();
  const { data: existing } = await sb
    .from("line_notifications")
    .select("id")
    .eq("ref_key", refKey)
    .maybeSingle();
  if (existing) return { status: "skipped" as const };

  const { data: profile } = await sb
    .from("profiles")
    .select("line_user_id")
    .eq("id", memberId)
    .single();

  if (!profile?.line_user_id) {
    await sb.from("line_notifications").insert({
      member_id: memberId,
      type,
      ref_key: refKey,
      status: "skipped",
      error_message: "no line_user_id",
    });
    return { status: "skipped" as const };
  }

  try {
    await pushMessage(profile.line_user_id, messages);
    await sb.from("line_notifications").insert({
      member_id: memberId,
      line_user_id: profile.line_user_id,
      type,
      ref_key: refKey,
      status: "sent",
    });
    return { status: "sent" as const };
  } catch (err) {
    await sb.from("line_notifications").insert({
      member_id: memberId,
      line_user_id: profile.line_user_id,
      type,
      ref_key: refKey,
      status: "failed",
      error_message: err instanceof Error ? err.message : "push failed",
    });
    return { status: "failed" as const };
  }
}

export async function notifyByAgeGroup(
  ageGroup: string,
  type: string,
  refKeyPrefix: string,
  messages: LineMessage[]
) {
  const sb = createAdminClient();
  let q = sb.from("profiles").select("id, line_user_id").not("line_user_id", "is", null);
  if (ageGroup !== "all") q = q.eq("age_group", ageGroup);
  const { data: recipients } = await q;

  const lineIds = (recipients ?? []).map((r) => r.line_user_id!).filter(Boolean);
  if (lineIds.length === 0) return { count: 0 };

  try {
    await multicastMessage(lineIds, messages);
    await sb.from("line_notifications").insert({
      type,
      ref_key: `${refKeyPrefix}:${ageGroup}:${Date.now()}`,
      status: "sent",
    });
  } catch (err) {
    await sb.from("line_notifications").insert({
      type,
      ref_key: `${refKeyPrefix}:${ageGroup}:${Date.now()}`,
      status: "failed",
      error_message: err instanceof Error ? err.message : "multicast failed",
    });
  }
  return { count: lineIds.length };
}
