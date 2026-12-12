import { NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeChallenge, getWebAuthnConfig } from "@/lib/auth/webauthn";
import { getActiveMemberId } from "@/lib/auth/active-member";
import { haversineMeters } from "@/lib/geo";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { challengeId, response, eventId, lat, lng } = await req.json();
  const challengeRow = await consumeChallenge(challengeId, "reauth");
  if (!challengeRow || challengeRow.user_id !== user.id) {
    return NextResponse.json({ error: "หมดเวลาสแกน กรุณาลองใหม่" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: cred } = await admin
    .from("webauthn_credentials")
    .select("id, public_key, counter, transports")
    .eq("id", response.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!cred) return NextResponse.json({ error: "ไม่พบข้อมูลลายนิ้วมือ" }, { status: 404 });

  const rawKey = typeof cred.public_key === "string"
    ? Uint8Array.from(Buffer.from(cred.public_key.replace(/^\\x/, ""), "hex")) as Uint8Array<ArrayBuffer>
    : Uint8Array.from(cred.public_key as Uint8Array) as Uint8Array<ArrayBuffer>;

  const { rpID, origin } = getWebAuthnConfig();
  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challengeRow.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: cred.id,
      publicKey: rawKey,
      counter: Number(cred.counter),
      transports: cred.transports ?? undefined,
    },
  });

  if (!verification.verified) {
    return NextResponse.json({ error: "ยืนยันลายนิ้วมือไม่สำเร็จ" }, { status: 401 });
  }

  await admin
    .from("webauthn_credentials")
    .update({ counter: verification.authenticationInfo.newCounter, last_used_at: new Date().toISOString() })
    .eq("id", cred.id);

  const activeId = await getActiveMemberId(user.id);

  // ตรวจ GPS สนาม (ถ้าเปิดใช้งาน geofence_enabled)
  const { data: geoRows } = await admin
    .from("settings")
    .select("key, value")
    .in("key", ["geofence_enabled", "field_lat", "field_lng", "field_radius_m"]);
  const geoMap = new Map((geoRows ?? []).map((r) => [r.key, r.value]));
  const geoEnabled = geoMap.get("geofence_enabled") === true || geoMap.get("geofence_enabled") === "true";

  if (geoEnabled) {
    if (typeof lat !== "number" || typeof lng !== "number") {
      return NextResponse.json({ error: "กรุณาเปิดตำแหน่ง GPS เพื่อยืนยันว่าอยู่ที่สนาม" }, { status: 400 });
    }
    const fLat = Number(geoMap.get("field_lat") ?? 7.0086);
    const fLng = Number(geoMap.get("field_lng") ?? 100.4747);
    const radius = Number(geoMap.get("field_radius_m") ?? 250);
    const dist = haversineMeters(lat, lng, fLat, fLng);
    if (dist > radius) {
      return NextResponse.json(
        { error: `คุณอยู่นอกพื้นที่สนาม (${Math.round(dist)} ม. > ${radius} ม.)` },
        { status: 403 }
      );
    }
  }

  // หากไม่ส่ง eventId มา ให้หากิจกรรมล่าสุดของวันนี้หรือใกล้ที่สุด
  let targetEventId = Number(eventId || 0);
  let eventTitle = "";
  if (!targetEventId) {
    const startOfDay = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
    const { data: ev } = await admin
      .from("events")
      .select("id, title")
      .gte("start_at", startOfDay)
      .order("start_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (ev) {
      targetEventId = ev.id;
      eventTitle = ev.title;
    }
  } else {
    const { data: ev } = await admin.from("events").select("title").eq("id", targetEventId).maybeSingle();
    eventTitle = ev?.title ?? "";
  }

  if (!targetEventId) {
    return NextResponse.json({ error: "วันนี้ยังไม่มีตารางซ้อม/แข่งขันในระบบ" }, { status: 404 });
  }

  const { error: attErr } = await admin.from("attendance").upsert(
    {
      event_id: targetEventId,
      member_id: activeId,
      status: "present",
      proof_method: "fingerprint",
      confirmed_at: new Date().toISOString(),
      lat: typeof lat === "number" ? lat : null,
      lng: typeof lng === "number" ? lng : null,
      checked_by: user.id,
      checked_at: new Date().toISOString(),
    },
    { onConflict: "event_id,member_id" }
  );
  if (attErr) return NextResponse.json({ error: attErr.message }, { status: 400 });

  return NextResponse.json({ ok: true, eventTitle });
}
