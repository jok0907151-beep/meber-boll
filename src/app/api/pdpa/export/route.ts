import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const [{ data: profile }, { data: memberships }, { data: invoices }, { data: consents }] =
    await Promise.all([
      sb.from("profiles").select("*").eq("id", user.id).single(),
      sb.from("memberships").select("*").eq("member_id", user.id),
      sb.from("invoices").select("*").eq("member_id", user.id),
      sb.from("pdpa_consents").select("*").eq("user_id", user.id),
    ]);

  const payload = {
    exported_at: new Date().toISOString(),
    user_id: user.id,
    email: user.email,
    profile,
    memberships,
    invoices,
    consents,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="klongrian-pdpa-${user.id.slice(0, 8)}.json"`,
    },
  });
}
