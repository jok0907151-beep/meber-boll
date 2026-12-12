import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { memberId } = (await req.json().catch(() => ({}))) as { memberId?: string };
  if (!memberId) return NextResponse.json({ error: "missing memberId" }, { status: 400 });

  if (memberId !== user.id) {
    const { data: child } = await sb
      .from("profiles")
      .select("id")
      .eq("id", memberId)
      .eq("parent_id", user.id)
      .maybeSingle();
    if (!child) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const store = await cookies();
  store.set("active_member_id", memberId, { httpOnly: true, sameSite: "lax", path: "/" });
  return NextResponse.json({ ok: true });
}
