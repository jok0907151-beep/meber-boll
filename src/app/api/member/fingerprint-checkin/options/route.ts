import { NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getWebAuthnConfig, saveChallenge } from "@/lib/auth/webauthn";

export async function POST() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data: creds } = await admin
    .from("webauthn_credentials")
    .select("id")
    .eq("user_id", user.id);

  if (!creds?.length) {
    return NextResponse.json({ error: "NO_PASSKEY" }, { status: 404 });
  }

  const { rpID } = getWebAuthnConfig();
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials: creds.map((c) => ({ id: c.id })),
    userVerification: "required",
  });
  const challengeId = await saveChallenge(options.challenge, "reauth", user.id);
  return NextResponse.json({ options, challengeId });
}
