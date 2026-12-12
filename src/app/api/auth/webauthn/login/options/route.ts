import { NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { getWebAuthnConfig, saveChallenge } from "@/lib/auth/webauthn";

export async function POST() {
  const { rpID } = getWebAuthnConfig();
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "preferred",
  });
  const challengeId = await saveChallenge(options.challenge, "authentication");
  return NextResponse.json({ options, challengeId });
}
