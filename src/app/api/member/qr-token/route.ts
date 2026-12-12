import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";
import { signMemberQr } from "@/lib/qr-token";

export async function GET() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const activeId = await getActiveMemberId(user.id);
  const { data: flag } = await sb.from("settings").select("value").eq("key", "dynamic_qr_enabled").maybeSingle();
  const isDynamic = flag?.value !== false && flag?.value !== "false";

  return NextResponse.json({
    value: isDynamic ? signMemberQr(activeId) : activeId,
    isDynamic,
  });
}
