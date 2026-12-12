"use server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export async function generateLinkCode() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error("unauthorized");

  let code = "KR-";
  for (let i = 0; i < 6; i++) {
    code += CHARS[crypto.randomInt(0, CHARS.length)];
  }
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const { error } = await sb.from("line_link_codes").insert({
    code,
    member_id: user.id,
    expires_at: expiresAt,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/member/link-line");
  return { code, expiresAt };
}

export async function unlinkLine() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error("unauthorized");

  const { error } = await sb
    .from("profiles")
    .update({ line_user_id: null, line_linked_at: null, line_display_name: null })
    .eq("id", user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/member/link-line");
  revalidatePath("/member");
}
