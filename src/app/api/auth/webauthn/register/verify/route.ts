import { NextResponse } from "next/server";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeChallenge, encodePublicKeyBytea, getWebAuthnConfig } from "@/lib/auth/webauthn";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { challengeId, response, deviceName } = await req.json();
  const challengeRow = await consumeChallenge(challengeId, "registration");
  if (!challengeRow || challengeRow.user_id !== user.id) {
    return NextResponse.json({ error: "challenge expired" }, { status: 400 });
  }

  const { rpID, origin } = getWebAuthnConfig();
  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge: challengeRow.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
  });

  if (!verification.verified || !verification.registrationInfo) {
    return NextResponse.json({ error: "verification failed" }, { status: 400 });
  }

  const admin = createAdminClient();
  // กรณีสมัครด้วยเบอร์โทร/LINE ที่ไม่มีอีเมล กำหนด synthetic email เพื่อให้ generateLink ทำงานได้
  if (!user.email) {
    await admin.auth.admin.updateUserById(user.id, {
      email: `${user.id}@passkey.klongrian.local`,
      email_confirm: true,
    });
  }

  const { credential } = verification.registrationInfo;
  const { error } = await admin.from("webauthn_credentials").insert({
    id: credential.id,
    user_id: user.id,
    public_key: encodePublicKeyBytea(credential.publicKey),
    counter: credential.counter,
    transports: response.response?.transports ?? [],
    device_name: deviceName || "อุปกรณ์ของฉัน",
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
