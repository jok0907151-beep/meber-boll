import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ClubRole } from "@/components/admin/nav-items";

export async function getCurrentProfile() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  return profile ? { sb, user, profile } : null;
}

export async function requireRole(allowed: ClubRole[]) {
  const ctx = await getCurrentProfile();
  if (!ctx) redirect("/login");
  if (!allowed.includes(ctx.profile.role as ClubRole)) {
    redirect("/member");
  }
  return ctx;
}
