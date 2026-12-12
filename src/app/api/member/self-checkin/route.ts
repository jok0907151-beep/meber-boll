import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveMemberId } from "@/lib/auth/active-member";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { event_id } = (await req.json().catch(() => ({}))) as { event_id?: number };
  if (!event_id) return NextResponse.json({ error: "missing event_id" }, { status: 400 });

  const activeId = await getActiveMemberId(user.id);
  const admin = createAdminClient();
  const { data: flag } = await admin.from("settings").select("value").eq("key", "self_checkin_enabled").maybeSingle();
  if (flag?.value === false || flag?.value === "false") {
    return NextResponse.json({ error: "ระบบเช็กชื่อด้วยตัวเองถูกปิดอยู่" }, { status: 403 });
  }

  const { error } = await admin.from("attendance").upsert(
    { event_id, member_id: activeId, status: "present", checked_by: user.id, checked_at: new Date().toISOString() },
    { onConflict: "event_id,member_id" }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ ok: true });
}
