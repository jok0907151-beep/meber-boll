import { NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getWebAuthnConfig, saveChallenge } from "@/lib/auth/webauthn";

export async function POST() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const [{ data: profile }, { data: creds }] = await Promise.all([
    admin.from("profiles").select("full_name").eq("id", user.id).single(),
    admin.from("webauthn_credentials").select("id").eq("user_id", user.id),
  ]);

  const { rpName, rpID } = getWebAuthnConfig();
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: user.email || user.phone || user.id,
    userDisplayName: profile?.full_name || "สมาชิก คลองเรียน เอฟซี",
    excludeCredentials: (creds ?? []).map((c) => ({ id: c.id })),
    authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
  });

  const challengeId = await saveChallenge(options.challenge, "registration", user.id);
  return NextResponse.json({ options, challengeId });
}
