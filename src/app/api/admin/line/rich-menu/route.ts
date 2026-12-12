import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildRichMenuDefinition } from "@/lib/line/rich-menu";

export async function POST() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: me } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (!me || me.role !== "owner") {
    return NextResponse.json({ error: "forbidden: owner only" }, { status: 403 });
  }

  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) return NextResponse.json({ error: "Missing LINE_CHANNEL_ACCESS_TOKEN" }, { status: 400 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://klongrian-fc.vercel.app";
  const def = buildRichMenuDefinition(appUrl);

  const createRes = await fetch("https://api.line.me/v2/bot/richmenu", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(def),
  });
  if (!createRes.ok) {
    return NextResponse.json({ error: await createRes.text() }, { status: 500 });
  }
  const { richMenuId } = (await createRes.json()) as { richMenuId: string };

  const imgPath = path.join(process.cwd(), "public", "line", "rich-menu.png");
  const imgBuf = await fs.readFile(imgPath).catch(() => null);
  if (imgBuf) {
    await fetch(`https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`, {
      method: "POST",
      headers: { "Content-Type": "image/png", Authorization: `Bearer ${token}` },
      body: new Uint8Array(imgBuf),
    });
    await fetch(`https://api.line.me/v2/bot/user/all/richmenu/${richMenuId}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  const admin = createAdminClient();
  await admin.from("settings").upsert({ key: "line_rich_menu_id", value: richMenuId });

  return NextResponse.json({ ok: true, richMenuId, imageUploaded: Boolean(imgBuf) });
}
