"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateUniqueAmount } from "@/lib/finance/unique-amount";

export type BillingMode = "daily_or_monthly" | "free_club_budget" | "shirt_copay" | "club_tournament";

function parseBangkokIso(dateStr: string, timeStr: string) {
  return new Date(`${dateStr}T${timeStr || "17:30"}:00+07:00`);
}

function parseOptionalDatetime(val: string | null | undefined) {
  const s = (val || "").trim();
  if (!s) return null;
  // datetime-local comes as YYYY-MM-DDTHH:mm in Bangkok local time
  const normalized = s.length === 16 ? `${s}:00+07:00` : s;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parseSponsors(raw: string) {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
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
  const { sb, user } = await requireRole(["owner", "finance", "coach"]);
  const admin = createAdminClient();
  const title = String(formData.get("title") || "").trim();
  const rawType = String(formData.get("type") || "training");
  const type = rawType === "match" || rawType === "activity" ? rawType : "training";
  const mode = String(formData.get("mode") || "single"); // single | daily
  const billingMode = (String(formData.get("billingMode") || "daily_or_monthly") as BillingMode);
  const memberFee = Math.max(0, Number(formData.get("memberFee") || 0));
  const clubSubsidy = Math.max(0, Number(formData.get("clubSubsidyPerPerson") || 0));
  const clubBudget = Math.max(0, Number(formData.get("clubBudgetTotal") || 0));
  const requiredApprovals = Math.max(0, Math.floor(Number(formData.get("requiredApprovals") || 0)));
  const regOpenAt = parseOptionalDatetime(String(formData.get("regOpenAt") || ""));
  const regCloseAt = parseOptionalDatetime(String(formData.get("regCloseAt") || ""));
  const sponsors = parseSponsors(String(formData.get("sponsors") || ""));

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

  const sharedPayload = {
    title,
    type,
    location,
    age_group: ageGroup,
    description,
    billing_mode: billingMode,
    member_fee: memberFee,
    club_subsidy_per_person: clubSubsidy,
    club_budget_total: clubBudget,
    required_approvals: requiredApprovals,
    reg_open_at: regOpenAt,
    reg_close_at: regCloseAt,
    sponsors,
    created_by: user.id,
  };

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
      const bangkokDay = new Date(`${dayKey}T12:00:00+07:00`).getDay();
      if (allowedDays.size > 0 && !allowedDays.has(bangkokDay)) continue;

      const sAt = parseBangkokIso(dayKey, startTime);
      const eAt = new Date(sAt.getTime() + durationHours * 3600000);
      rows.push({
        ...sharedPayload,
        start_at: sAt.toISOString(),
        end_at: eAt.toISOString(),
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
      after: { title, type, billingMode, count: rows.length, location, durationHours },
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
        ...sharedPayload,
        start_at: sAt.toISOString(),
        end_at: eAt.toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "create",
      entity: "event",
      entity_id: String(inserted?.id ?? ""),
      after: { title, type, billingMode, memberFee, clubSubsidy, clubBudget, requiredApprovals, start_at: sAt.toISOString(), location },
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
  const rawType = String(formData.get("type") || "training");
  const type = rawType === "match" || rawType === "activity" ? rawType : "training";
  const dateStr = String(formData.get("date") || "").trim();
  const startTime = String(formData.get("startTime") || "17:30").trim();
  const durationHours = Math.max(0.5, Math.min(12, Number(formData.get("durationHours") || 2)));
  const location = String(formData.get("location") || "สนามคลองเรียน 2").trim();
  const ageGroup = String(formData.get("ageGroup") || "").trim() || null;
  const description = String(formData.get("description") || "").trim() || null;
  const billingMode = (String(formData.get("billingMode") || "daily_or_monthly") as BillingMode);
  const memberFee = Math.max(0, Number(formData.get("memberFee") || 0));
  const clubSubsidy = Math.max(0, Number(formData.get("clubSubsidyPerPerson") || 0));
  const clubBudget = Math.max(0, Number(formData.get("clubBudgetTotal") || 0));
  const requiredApprovals = Math.max(0, Math.floor(Number(formData.get("requiredApprovals") || 0)));
  const regOpenAt = parseOptionalDatetime(String(formData.get("regOpenAt") || ""));
  const regCloseAt = parseOptionalDatetime(String(formData.get("regCloseAt") || ""));
  const sponsors = parseSponsors(String(formData.get("sponsors") || ""));

  if (!id || !title || !dateStr) throw new Error("กรุณากรอกข้อมูลให้ครบ");

  const { data: before } = await sb
    .from("events")
    .select("id, title, type, start_at, end_at, location, age_group, description, billing_mode, member_fee, club_subsidy_per_person, club_budget_total, required_approvals")
    .eq("id", id)
    .single();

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
    billing_mode: billingMode,
    member_fee: memberFee,
    club_subsidy_per_person: clubSubsidy,
    club_budget_total: clubBudget,
    required_approvals: requiredApprovals,
    reg_open_at: regOpenAt,
    reg_close_at: regCloseAt,
    sponsors,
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
  revalidatePath(`/admin/events/${id}`);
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

  const nextStart = targetDate ? parseBangkokIso(targetDate, bangkokTime) : new Date(srcStart.getTime() + 86400000);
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
      billing_mode: src.billing_mode,
      member_fee: src.member_fee,
      club_subsidy_per_person: src.club_subsidy_per_person,
      club_budget_total: src.club_budget_total,
      required_approvals: src.required_approvals,
      sponsors: src.sponsors ?? [],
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
  const reason = String(formData.get("reason") || "ฝนตก / คนไม่ครบ").trim();
  const { data: before } = await sb.from("events").select("id, title, is_cancelled").eq("id", id).single();
  if (!before) throw new Error("ไม่พบกิจกรรม");

  const nextTitle = before.title.startsWith("[ยกเลิกฟรี]") ? before.title : `[ยกเลิกฟรี] ${before.title}`;
  const { error } = await sb.from("events").update({ title: nextTitle, is_cancelled: true }).eq("id", id);
  if (error) throw new Error(error.message);

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "cancel_free",
    entity: "event",
    entity_id: String(id),
    before,
    after: { title: nextTitle, is_cancelled: true, reason },
  });

  revalidatePath("/admin/events");
  revalidatePath(`/admin/events/${id}`);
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

export async function approveEventBudget(formData: FormData) {
  const { sb, user } = await requireRole(["owner", "finance", "coach"]);
  const admin = createAdminClient();
  const eventId = Number(formData.get("eventId"));
  const decision = String(formData.get("decision") || "approved") === "rejected" ? "rejected" : "approved";
  const comment = String(formData.get("comment") || "").trim() || null;

  const { error } = await sb.from("event_approvals").upsert(
    { event_id: eventId, approver_id: user.id, decision, comment },
    { onConflict: "event_id,approver_id" }
  );
  if (error) throw new Error(error.message);

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "approve_event_budget",
    entity: "event",
    entity_id: String(eventId),
    after: { decision, comment },
  });

  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/events");
}

export async function recordClubExpenseFromEvent(formData: FormData) {
  const { user } = await requireRole(["owner", "finance"]);
  const admin = createAdminClient();
  const eventId = Number(formData.get("eventId"));
  const walletId = Number(formData.get("walletId"));
  const categoryId = Number(formData.get("categoryId"));
  const amount = Math.max(0, Number(formData.get("amount") || 0));
  const note = String(formData.get("note") || "").trim();

  if (!eventId || !walletId || !categoryId || amount <= 0) {
    throw new Error("กรุณาเลือกกระเป๋าเงิน หมวดหมู่ และจำนวนเงินให้ถูกต้อง");
  }

  const [{ data: ev }, { count: approvedCount }] = await Promise.all([
    admin.from("events").select("title, required_approvals").eq("id", eventId).single(),
    admin.from("event_approvals").select("*", { count: "exact", head: true }).eq("event_id", eventId).eq("decision", "approved"),
  ]);

  if (!ev) throw new Error("ไม่พบกิจกรรม");
  if ((ev.required_approvals ?? 0) > 0 && (approvedCount ?? 0) < ev.required_approvals) {
    throw new Error(`ต้องได้รับการอนุมัติอย่างน้อย ${ev.required_approvals} คนก่อน (ปัจจุบัน ${approvedCount ?? 0} คน)`);
  }

  const { error } = await admin.from("transactions").insert({
    wallet_id: walletId,
    category_id: categoryId,
    type: "expense",
    amount,
    status: "posted",
    note: note || `เบิกงบชมรมสำหรับกิจกรรม #${eventId}: ${ev.title}`,
    created_by: user.id,
  });
  if (error) throw new Error(error.message);

  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "event_club_expense",
    entity: "event",
    entity_id: String(eventId),
    after: { walletId, categoryId, amount, note },
  });

  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/finance");
}

export async function adminRegisterMemberToEvent(formData: FormData) {
  const { user } = await requireRole(["owner", "finance", "coach"]);
  const admin = createAdminClient();
  const eventId = Number(formData.get("eventId"));
  const memberIdInput = String(formData.get("memberId") || "").trim();
  const regCode = String(formData.get("regCode") || "").trim();
  const shirtSize = String(formData.get("shirtSize") || "").trim() || null;
  const shirtNumber = String(formData.get("shirtNumber") || "").trim() || null;
  const sponsorName = String(formData.get("sponsorName") || "").trim() || null;

  if (!eventId || (!memberIdInput && !regCode)) {
    throw new Error("กรุณาเลือกสมาชิกหรือกรอกรหัสประจำตัว");
  }

  let resolvedMemberId = memberIdInput;
  if (!resolvedMemberId && regCode) {
    const { data: found } = await admin
      .from("profiles")
      .select("id")
      .or(`member_code_10.eq.${regCode},member_code.eq.${regCode},checkin_pin.eq.${regCode}`)
      .maybeSingle();
    if (!found) throw new Error(`ไม่พบสมาชิกที่ใช้รหัส "${regCode}"`);
    resolvedMemberId = found.id;
  }

  const [{ data: ev }, { data: ms }, { data: member }] = await Promise.all([
    admin.from("events").select("id, billing_mode, member_fee, is_cancelled").eq("id", eventId).single(),
    admin.from("memberships").select("end_date").eq("member_id", resolvedMemberId).eq("status", "active").order("end_date", { ascending: false }).limit(1).maybeSingle(),
    admin.from("profiles").select("id, full_name, is_goalkeeper").eq("id", resolvedMemberId).single(),
  ]);
  if (!ev || !member) throw new Error("ไม่พบข้อมูลกิจกรรมหรือสมาชิก");

  const hasMonthly = ms?.end_date ? new Date(ms.end_date) >= new Date() : false;
  const isGk = !!member.is_goalkeeper;
  let paymentStatus: "monthly_covered" | "free" | "unpaid" = "unpaid";
  let amountDue = Number(ev.member_fee ?? 0);

  if (ev.billing_mode === "free_club_budget" || ev.billing_mode === "club_tournament" || isGk) {
    paymentStatus = "free";
    amountDue = 0;
  } else if (ev.billing_mode === "daily_or_monthly" && hasMonthly) {
    paymentStatus = "monthly_covered";
    amountDue = 0;
  }

  await Promise.all([
    admin.from("attendance").upsert(
      {
        event_id: eventId,
        member_id: resolvedMemberId,
        status: "present",
        checked_by: user.id,
        checked_at: new Date().toISOString(),
      },
      { onConflict: "event_id,member_id" }
    ),
    admin.from("event_rsvps").upsert(
      {
        event_id: String(eventId),
        member_id: resolvedMemberId,
        status: "accepted",
        shirt_size: shirtSize,
        shirt_number: shirtNumber,
        sponsor_name: sponsorName,
        amount_due: amountDue,
        payment_status: paymentStatus,
        responded_at: new Date().toISOString(),
      },
      { onConflict: "event_id,member_id" }
    ),
  ]);

  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/events");
}

export async function createInvoicesForEvent(formData: FormData) {
  const { user } = await requireRole(["owner", "finance", "coach"]);
  const admin = createAdminClient();
  const eventId = Number(formData.get("eventId"));
  if (!eventId) throw new Error("ไม่พบรหัสกิจกรรม");

  const [{ data: ev }, { data: attRows }, { data: rsvpRows }, { data: memberships }, { data: members }, { data: openInvs }] =
    await Promise.all([
      admin.from("events").select("id, title, billing_mode, member_fee, is_cancelled").eq("id", eventId).single(),
      admin.from("attendance").select("member_id").eq("event_id", eventId),
      admin.from("event_rsvps").select("member_id, status, payment_status, amount_due").eq("event_id", String(eventId)),
      admin.from("memberships").select("member_id, end_date").eq("status", "active"),
      admin.from("profiles").select("id, is_goalkeeper"),
      admin.from("invoices").select("unique_amount, member_id, notes").in("status", ["unpaid", "overdue"]),
    ]);

  if (!ev) throw new Error("ไม่พบกิจกรรม");
  if (ev.is_cancelled) throw new Error("กิจกรรมนี้ถูกยกเลิกฟรีแล้ว ไม่สามารถออกบิลได้");

  const baseFee = Number(ev.member_fee ?? 0);
  if (ev.billing_mode === "free_club_budget" || ev.billing_mode === "club_tournament" || baseFee <= 0) {
    throw new Error("กิจกรรมนี้เป็นกิจกรรมฟรีหรือไม่มีค่าใช้จ่ายสมาชิก");
  }

  const now = new Date();
  const monthlySet = new Set(
    (memberships ?? []).filter((m) => m.end_date && new Date(m.end_date) >= now).map((m) => m.member_id)
  );
  const gkSet = new Set((members ?? []).filter((m) => m.is_goalkeeper).map((m) => m.id));
  const usedAmounts = new Set((openInvs ?? []).map((i) => Number(i.unique_amount)));
  const alreadyBilledSet = new Set(
    (openInvs ?? [])
      .filter((i) => String(i.notes || "").includes(`#EV${eventId}`))
      .map((i) => i.member_id)
  );

  const participantIds = Array.from(
    new Set([
      ...(attRows ?? []).map((a) => a.member_id),
      ...(rsvpRows ?? []).filter((r) => r.status === "accepted").map((r) => r.member_id),
    ])
  );

  const dueDate = now.toISOString().slice(0, 10);
  const toInsert: Record<string, unknown>[] = [];
  for (const mid of participantIds) {
    if (alreadyBilledSet.has(mid)) continue;
    if (ev.billing_mode === "daily_or_monthly" && (monthlySet.has(mid) || gkSet.has(mid))) continue;
    const uniqueAmount = generateUniqueAmount(baseFee, usedAmounts);
    usedAmounts.add(uniqueAmount);
    toInsert.push({
      member_id: mid,
      amount: baseFee,
      unique_amount: uniqueAmount,
      due_date: dueDate,
      status: "unpaid",
      notes: `ค่ากิจกรรม #EV${eventId}: ${ev.title}`,
    });
  }

  if (toInsert.length > 0) {
    const { error } = await admin.from("invoices").insert(toInsert);
    if (error) throw new Error(error.message);
    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "event_create_invoices",
      entity: "event",
      entity_id: String(eventId),
      after: { count: toInsert.length, amount: baseFee, title: ev.title },
    });
  }

  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/events");
  revalidatePath("/admin/finance/invoices");
  revalidatePath("/member");
}
