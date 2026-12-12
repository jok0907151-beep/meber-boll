import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyMember } from "@/lib/line/notify";
import { buildExpiringFlex } from "@/lib/line/templates";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const sb = createAdminClient();
  const bangkokNow = new Date(Date.now() + 7 * 3600 * 1000);
  const target = new Date(bangkokNow.getTime() + 3 * 86400 * 1000).toISOString().slice(0, 10);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://klongrian-fc.vercel.app";

  const { data: expiring } = await sb
    .from("memberships")
    .select("id, member_id, end_date, profiles(full_name), packages(name)")
    .eq("status", "active")
    .eq("end_date", target);

  let sent = 0;
  let skipped = 0;

  for (const m of expiring ?? []) {
    if (!m.member_id) continue;
    const prof = m.profiles as unknown as { full_name?: string } | null;
    const pkg = m.packages as unknown as { name?: string } | null;
    const res = await notifyMember(
      m.member_id,
      "expiring_3d",
      `expiring_3d:${m.id}:${m.end_date}`,
      [
        buildExpiringFlex(
          prof?.full_name || "สมาชิก",
          pkg?.name || "สมาชิก",
          m.end_date,
          3,
          `${appUrl}/member`
        ),
      ]
    );
    if (res.status === "sent") sent++;
    else skipped++;
  }

  return NextResponse.json({ ok: true, targetDate: target, sent, skipped });
}
