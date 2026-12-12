import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyByAgeGroup } from "@/lib/line/notify";
import { buildAnnouncementFlex } from "@/lib/line/templates";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: me } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (!me || !["owner", "finance", "coach"].includes(me.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { ageGroup = "all", title, body } = (await req.json().catch(() => ({}))) as {
    ageGroup?: string;
    title?: string;
    body?: string;
  };
  if (!title?.trim() || !body?.trim()) {
    return NextResponse.json({ error: "กรุณากรอกหัวข้อและข้อความ" }, { status: 400 });
  }

  const res = await notifyByAgeGroup(ageGroup, "broadcast", "broadcast", [
    buildAnnouncementFlex(title.trim(), body.trim(), ageGroup),
  ]);

  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    actor_id: user.id,
    action: "line_broadcast",
    entity: "line_notification",
    entity_id: ageGroup,
    after: { title: title.trim(), count: res.count },
  });

  return NextResponse.json({ ok: true, count: res.count });
}
