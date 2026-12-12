import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data } = await sb
    .from("profiles")
    .select("id, full_name, age_group, birth_date, jersey_number")
    .eq("parent_id", user.id)
    .order("created_at");

  return NextResponse.json({ children: data ?? [] });
}

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { fullName, birthDate, ageGroup } = (await req.json().catch(() => ({}))) as {
    fullName?: string;
    birthDate?: string;
    ageGroup?: string;
  };
  if (!fullName?.trim()) return NextResponse.json({ error: "กรุณาระบุชื่อบุตรหลาน" }, { status: 400 });

  const admin = createAdminClient();
  const syntheticEmail = `child-${crypto.randomUUID()}@child.klongrian.local`;
  const { data: created, error: userErr } = await admin.auth.admin.createUser({
    email: syntheticEmail,
    email_confirm: true,
    user_metadata: { full_name: fullName.trim() },
    app_metadata: { managed_by_parent: user.id },
  });
  if (userErr || !created.user) {
    return NextResponse.json({ error: userErr?.message || "สร้างบัญชีบุตรหลานไม่สำเร็จ" }, { status: 400 });
  }

  const { error: profErr } = await admin
    .from("profiles")
    .update({
      parent_id: user.id,
      full_name: fullName.trim(),
      birth_date: birthDate || null,
      age_group: ageGroup || null,
    })
    .eq("id", created.user.id);

  if (profErr) return NextResponse.json({ error: profErr.message }, { status: 400 });
  return NextResponse.json({ ok: true, id: created.user.id });
}
