import { createAdminClient } from "@/lib/supabase/admin";

export function getWebAuthnConfig() {
  return {
    rpName: process.env.WEBAUTHN_RP_NAME || "คลองเรียน เอฟซี",
    rpID: process.env.WEBAUTHN_RP_ID || "localhost",
    origin: process.env.WEBAUTHN_ORIGIN || "http://localhost:3000",
  };
}

export function encodePublicKeyBytea(publicKey: Uint8Array): string {
  return "\\x" + Buffer.from(publicKey).toString("hex");
}

export function decodePublicKeyBytea(raw: unknown): Uint8Array<ArrayBuffer> {
  if (typeof raw === "string") {
    const clean = raw.startsWith("\\x") ? raw.slice(2) : raw;
    return Uint8Array.from(Buffer.from(clean, "hex")) as Uint8Array<ArrayBuffer>;
  }
  return Uint8Array.from(raw as Uint8Array) as Uint8Array<ArrayBuffer>;
}

export async function saveChallenge(
  challenge: string,
  type: "registration" | "authentication" | "reauth",
  userId?: string
) {
  const sb = createAdminClient();
  const { data, error } = await sb
    .from("webauthn_challenges")
    .insert({ challenge, type, user_id: userId ?? null })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function consumeChallenge(
  challengeId: string,
  type: "registration" | "authentication" | "reauth"
) {
  const sb = createAdminClient();
  const { data } = await sb
    .from("webauthn_challenges")
    .select("id, user_id, challenge, expires_at")
    .eq("id", challengeId)
    .eq("type", type)
    .maybeSingle();

  if (!data || new Date(data.expires_at) < new Date()) return null;
  await sb.from("webauthn_challenges").delete().eq("id", challengeId);
  return data;
}
