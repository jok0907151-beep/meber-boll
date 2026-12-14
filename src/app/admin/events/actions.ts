"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";

function parseBangkokIso(dateStr: string, timeStr: string) {
  return new Date(`${dateStr}T${timeStr || "17:30"}:00+07:00`);
}

function buildDescription(rawDesc: string, feeMode: string, gkFree: boolean, ruleNote: string) {
  const tags: string[] = [];
  if (feeMode) tags.push(`การเก็บเงิน: ${feeMode}`);
  if (gkFree) tags.push("ประตูฟรี");
  if (ruleNote) tags.push(`กติกา: ${ruleNote}`);
  const header = tags.length ? `[${tags.join(" | ")}]` : "";
  return [header, rawDesc].filter(Boolean).join(" ").trim() || null;
}

export async function createEvent(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const admin = createAdminClient();
  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "training") === "match" ? "match" : "training";
  const mode = String(formData.get("mode") || "single"); // single | daily
  const dateStr = String(formData.get("date") || "").trim();
  const endDateStr = String(formData.get("endDate") || "").trim();
  const startAtLegacy = String(formData.get("startAt") || "").trim();
  const startTime = String(formData.get("startTime") || "17:30").trim();
  const durationHours = Math.max(0.5, Math.min(12, Number(formData.get("durationHours") || 2)));
  const location = String(formData.get("location") || "สนามคลองเรียน 2").trim();
  const ageGroup = String(formData.get("ageGroup") || "").trim() || null;
  const rawDesc = String(formData.get("description") || "").trim();
  const feeMode = String(formData.get("feeMode") || "").trim();
  const gkFree = formData.get("gkFree") === "on" || formData.get("gkFree") === "true";
  const ruleNote = String(formData.get("ruleNote") || "").trim();
  const weekdaysRaw = formData.getAll("weekdays").map(String);
  const allowedDays = new Set(weekdaysRaw.map(Number).filter((n) => !Number.isNaN(n)));

  if (!title) throw new Error("กรุณากรอกชื่อกิจกรรม");

  const description = buildDescription(rawDesc, feeMode, gkFree, ruleNote);

  if (mode === "daily" && dateStr && endDateStr) {
    const startD = new Date(`${dateStr}T00:00:00+07:00`);
    const endD = new Date(`${endDateStr}T00:00:00+07:00`);
    if (Number.isNaN(startD.getTime()) || Number.isNaN(endD.getTime()) || endD < startD) {
      throw new Error("ช่วงวันที่ไม่ถูกต้อง");
    }
    const rows: Record<string, unknown>[] = [];
    for (let ts = startD.getTime(), count = 0; ts <= endD.getTime() && count < 60; ts += 86400000) {
      const cur = new Date(ts);
      const dayKey = cur.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
      // Weekday in Bangkok (0=Sun .. 6=Sat)
      const bangkokDay = new Date(`${dayKey}T12:00:00+07:00`).getDay();
      if (allowedDays.size > 0 && !allowedDays.has(bangkokDay)) continue;

      const sAt = parseBangkokIso(dayKey, startTime);
      const eAt = new Date(sAt.getTime() + durationHours * 3600000);
      rows.push({
        title,
        type,
        start_at: sAt.toISOString(),
        end_at: eAt.toISOString(),
        location,
        age_group: ageGroup,
        description,
        created_by: user.id,
      });
      count++;
    }
    if (rows.length === 0) throw new Error("ไม่พบวันที่ตรงกับวันในสัปดาห์ที่เลือก");

    const { error } = await sb.from("events").insert(rows);
    if (error) throw new Error(error.message);

    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "batch_create",
      entity: "event",
      entity_id: `${dateStr}..${endDateStr}`,
      after: { title, type, count: rows.length, location, durationHours },
    });
  } else {
    const sAt = startAtLegacy
      ? new Date(startAtLegacy)
      : dateStr
        ? parseBangkokIso(dateStr, startTime)
        : null;
    if (!sAt || Number.isNaN(sAt.getTime())) throw new Error("กรุณาระบุวันและเวลาเริ่มกิจกรรม");
    const eAt = new Date(sAt.getTime() + durationHours * 3600000);

    const { data: inserted, error } = await sb
      .from("events")
      .insert({
        title,
        type,
        start_at: sAt.toISOString(),
        end_at: eAt.toISOString(),
        location,
        age_group: ageGroup,
        description,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "create",
      entity: "event",
      entity_id: String(inserted?.id ?? ""),
      after: { title, type, start_at: sAt.toISOString(), location, durationHours },
    });
  }

  revalidatePath("/admin/events");
  revalidatePath("/member/schedule");
  revalidatePath("/member/activities");
}

export async function updateEvent(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const admin = createAdminClient();
  const id = Number(formData.get("id"));
  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "training") === "match" ? "match" : "training";
  const dateStr = String(formData.get("date") || "").trim();
  const startTime = String(formData.get("startTime") || "17:30").trim();
  const durationHours = Math.max(0.5, Math.min(12, Number(formData.get("durationHours") || 2)));
  const location = String(formData.get("location") || "สนามคลองเรียน 2").trim();
  const ageGroup = String(formData.get("ageGroup") || "").trim() || null;
  const description = String(formData.get("description") || "").trim() || null;

  if (!id || !title || !dateStr) throw new Error("กรุณากรอกข้อมูลให้ครบ");

  const { data: before } = await sb.from("events").select("id, title, type, start_at, end_at, location, age_group, description").eq("id", id).single();

  const sAt = parseBangkokIso(dateStr, startTime);
  const eAt = new Date(sAt.getTime() + durationHours * 3600000);
  const after = {
    title,
    type,
    start_at: sAt.toISOString(),
    end_at: eAt.toISOString(),
    location,
    age_group: ageGroup,
    description,
  };

  const { error } = await sb.from("events").update(after).eq("id", id);
  if (error) throw new Error(error.message);

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "update",
    entity: "event",
    entity_id: String(id),
    before,
    after,
  });

  revalidatePath("/admin/events");
  revalidatePath("/member/schedule");
  revalidatePath("/member/activities");
}

export async function cloneEvent(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const admin = createAdminClient();
  const sourceId = Number(formData.get("sourceId"));
  const targetDate = String(formData.get("targetDate") || "").trim();
  const customTitle = String(formData.get("title") || "").trim();

  const { data: src, error: srcErr } = await sb.from("events").select("*").eq("id", sourceId).single();
  if (srcErr || !src) throw new Error("ไม่พบกิจกรรมต้นฉบับ");

  const srcStart = new Date(src.start_at);
  const durationMs = src.end_at ? Math.max(1800000, new Date(src.end_at).getTime() - srcStart.getTime()) : 7200000;
  const bangkokTime = srcStart.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" });

  let nextStart: Date;
  if (targetDate) {
    nextStart = parseBangkokIso(targetDate, bangkokTime);
  } else {
    nextStart = new Date(srcStart.getTime() + 86400000);
  }
  const nextEnd = new Date(nextStart.getTime() + durationMs);
  const newTitle = customTitle || src.title;

  const { data: inserted, error } = await sb
    .from("events")
    .insert({
      title: newTitle,
      type: src.type,
      start_at: nextStart.toISOString(),
      end_at: nextEnd.toISOString(),
      location: src.location,
      age_group: src.age_group,
      description: src.description,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "clone",
    entity: "event",
    entity_id: String(inserted?.id ?? ""),
    before: { source_id: sourceId, source_title: src.title },
    after: { title: newTitle, start_at: nextStart.toISOString() },
  });

  revalidatePath("/admin/events");
  revalidatePath("/member/schedule");
  revalidatePath("/member/activities");
}

export async function cancelEventFree(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const admin = createAdminClient();
  const id = Number(formData.get("id"));
  const { data: before } = await sb.from("events").select("id, title, description").eq("id", id).single();
  if (!before) throw new Error("ไม่พบกิจกรรม");

  const nextTitle = before.title.startsWith("[ยกเลิกฟรี]") ? before.title : `[ยกเลิกฟรี] ${before.title}`;
  const { error } = await sb.from("events").update({ title: nextTitle }).eq("id", id);
  if (error) throw new Error(error.message);

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "cancel_free",
    entity: "event",
    entity_id: String(id),
    before,
    after: { title: nextTitle },
  });

  revalidatePath("/admin/events");
  revalidatePath("/member/schedule");
}

export async function deleteEvent(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "coach"]);
  const admin = createAdminClient();
  const id = Number(formData.get("id"));
  const { data: before } = await sb.from("events").select("id, title, start_at, location").eq("id", id).single();
  const { error } = await sb.from("events").delete().eq("id", id);
  if (error) throw new Error(error.message);

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "delete",
    entity: "event",
    entity_id: String(id),
    before,
  });

  revalidatePath("/admin/events");
  revalidatePath("/member/schedule");
  revalidatePath("/member/activities");
}
