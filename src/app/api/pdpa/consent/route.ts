import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const policyVersion = typeof body.policyVersion === "string" ? body.policyVersion : "1.0";
  const consentMarketing = Boolean(body.consentMarketing);
  const userAgent = req.headers.get("user-agent") ?? "";

  const { error } = await sb.from("pdpa_consents").insert({
    user_id: user.id,
    policy_version: policyVersion,
    consent_marketing: consentMarketing,
    user_agent: userAgent,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
