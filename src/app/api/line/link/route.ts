import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { idToken } = (await req.json().catch(() => ({}))) as { idToken?: string };
  if (!idToken || !process.env.LINE_CHANNEL_ID) {
    return NextResponse.json({ error: "missing idToken or LINE_CHANNEL_ID" }, { status: 400 });
  }

  const verifyRes = await fetch("https://api.line.me/oauth2/v2.1/verify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      id_token: idToken,
      client_id: process.env.LINE_CHANNEL_ID,
    }),
  });
  if (!verifyRes.ok) {
    return NextResponse.json({ error: "invalid LINE idToken" }, { status: 401 });
  }

  const info = (await verifyRes.json()) as { sub?: string; name?: string };
  if (!info.sub) return NextResponse.json({ error: "missing sub" }, { status: 401 });

  const { error } = await sb
    .from("profiles")
    .update({
      line_user_id: info.sub,
      line_linked_at: new Date().toISOString(),
      line_display_name: info.name ?? null,
    })
    .eq("id", user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, displayName: info.name ?? null });
}
