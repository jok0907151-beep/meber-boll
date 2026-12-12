import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

const COOKIE_KEY = "active_member_id";

export async function getActiveMemberId(userId: string): Promise<string> {
  const store = await cookies();
  const candidate = store.get(COOKIE_KEY)?.value;
  if (!candidate || candidate === userId) return userId;

  const sb = await createClient();
  const { data: child } = await sb
    .from("profiles")
    .select("id")
    .eq("id", candidate)
    .eq("parent_id", userId)
    .maybeSingle();

  return child ? child.id : userId;
}
