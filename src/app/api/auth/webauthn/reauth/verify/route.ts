import { NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeChallenge, getWebAuthnConfig } from "@/lib/auth/webauthn";
import { setReauthCookie } from "@/lib/auth/reauth";

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { challengeId, response } = await req.json();
  const challengeRow = await consumeChallenge(challengeId, "reauth");
  if (!challengeRow || challengeRow.user_id !== user.id) {
    return NextResponse.json({ error: "challenge expired" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: cred } = await admin
    .from("webauthn_credentials")
    .select("id, public_key, counter, transports")
    .eq("id", response.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!cred) return NextResponse.json({ error: "credential not found" }, { status: 404 });

  const rawKey = typeof cred.public_key === "string"
    ? Uint8Array.from(Buffer.from(cred.public_key.replace(/^\\x/, ""), "hex")) as Uint8Array<ArrayBuffer>
    : Uint8Array.from(cred.public_key as Uint8Array) as Uint8Array<ArrayBuffer>;

  const { rpID, origin } = getWebAuthnConfig();
  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challengeRow.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: cred.id,
      publicKey: rawKey,
      counter: Number(cred.counter),
      transports: cred.transports ?? undefined,
    },
  });

  if (!verification.verified) {
    return NextResponse.json({ error: "verification failed" }, { status: 401 });
  }

  await setReauthCookie(user.id);
  return NextResponse.json({ ok: true });
}
