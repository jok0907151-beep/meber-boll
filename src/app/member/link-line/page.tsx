import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LinkCodeCard } from "./link-code-card";

export const instant = false;

export default async function LinkLinePage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();

  const [{ data: profile }, { data: activeCode }] = await Promise.all([
    sb.from("profiles").select("line_user_id, line_display_name").eq("id", user!.id).single(),
    sb
      .from("line_link_codes")
      .select("code")
      .eq("member_id", user!.id)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6">
      <Link href="/member" className="mb-4 inline-block text-sm font-bold text-secondary">
        ← กลับหน้าแรก
      </Link>
      <LinkCodeCard
        linkedName={profile?.line_user_id ? profile.line_display_name || "LINE User" : null}
        initialCode={activeCode?.code ?? null}
      />
    </main>
  );
}
