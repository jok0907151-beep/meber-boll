import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: me } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (!me || !["owner", "finance", "coach"].includes(me.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { event_id, member_id, status = "present" } = (await req.json().catch(() => ({}))) as {
    event_id?: number;
    member_id?: string;
    status?: "present" | "late";
  };
  if (!event_id || !member_id) {
    return NextResponse.json({ error: "missing event_id or member_id" }, { status: 400 });
  }

  const admin = createAdminClient();
  const [{ data: member }, { data: ms }] = await Promise.all([
    admin.from("profiles").select("id, full_name, age_group").eq("id", member_id).maybeSingle(),
    admin
      .from("memberships")
      .select("end_date")
      .eq("member_id", member_id)
      .order("end_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!member) return NextResponse.json({ error: "ไม่พบสมาชิกจาก QR นี้" }, { status: 404 });

  const { error } = await admin.from("attendance").upsert(
    { event_id, member_id, status, checked_by: user.id, checked_at: new Date().toISOString() },
    { onConflict: "event_id,member_id" }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const active = ms?.end_date ? new Date(ms.end_date) >= new Date() : false;
  return NextResponse.json({
    ok: true,
    member: { id: member.id, fullName: member.full_name, ageGroup: member.age_group, active },
  });
}
