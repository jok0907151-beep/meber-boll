import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveMemberId } from "@/lib/auth/active-member";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { attendanceId, accept } = (await req.json().catch(() => ({}))) as {
    attendanceId?: number;
    accept?: boolean;
  };
  if (!attendanceId) return NextResponse.json({ error: "missing attendanceId" }, { status: 400 });

  const activeId = await getActiveMemberId(user.id);
  const admin = createAdminClient();

  const { error } = await admin
    .from("attendance")
    .update({
      status: accept ? "present" : "rejected",
      proof_method: accept ? "manual_confirmed" : "manual_rejected",
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", attendanceId)
    .in("member_id", [user.id, activeId])
    .eq("status", "pending_confirm");

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
