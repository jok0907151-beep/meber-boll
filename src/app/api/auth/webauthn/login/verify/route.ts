import { NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeChallenge, getWebAuthnConfig } from "@/lib/auth/webauthn";

function parsePublicKey(raw: unknown): Uint8Array<ArrayBuffer> {
  if (typeof raw === "string") {
    const clean = raw.startsWith("\\x") ? raw.slice(2) : raw;
    return Uint8Array.from(Buffer.from(clean, "hex")) as Uint8Array<ArrayBuffer>;
  }
  return Uint8Array.from(raw as Uint8Array) as Uint8Array<ArrayBuffer>;
}

export async function POST(req: Request) {
  const { challengeId, response } = await req.json();
  const challengeRow = await consumeChallenge(challengeId, "authentication");
  if (!challengeRow) return NextResponse.json({ error: "challenge expired" }, { status: 400 });

  const admin = createAdminClient();
  const { data: cred } = await admin
    .from("webauthn_credentials")
    .select("id, user_id, public_key, counter, transports")
    .eq("id", response.id)
    .maybeSingle();

  if (!cred) return NextResponse.json({ error: "ไม่พบ Passkey นี้ในระบบ" }, { status: 404 });

  const { rpID, origin } = getWebAuthnConfig();
  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challengeRow.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: cred.id,
      publicKey: parsePublicKey(cred.public_key),
      counter: Number(cred.counter),
      transports: cred.transports ?? undefined,
    },
  });

  if (!verification.verified) {
    return NextResponse.json({ error: "ยืนยันตัวตนไม่สำเร็จ" }, { status: 401 });
  }

  await admin
    .from("webauthn_credentials")
    .update({ counter: verification.authenticationInfo.newCounter, last_used_at: new Date().toISOString() })
    .eq("id", cred.id);

  const { data: userRes } = await admin.auth.admin.getUserById(cred.user_id);
  const email = userRes.user?.email || `${cred.user_id}@passkey.klongrian.local`;
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (linkErr || !linkData?.properties?.hashed_token) {
    return NextResponse.json({ error: "ไม่สามารถสร้าง session ได้" }, { status: 500 });
  }

  const sb = await createClient();
  const { error: otpErr } = await sb.auth.verifyOtp({
    token_hash: linkData.properties.hashed_token,
    type: "magiclink",
  });
  if (otpErr) return NextResponse.json({ error: otpErr.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
