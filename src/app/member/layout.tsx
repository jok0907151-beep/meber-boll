import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/member/bottom-nav";
import { MemberHeader } from "@/components/member/member-header";
import { PdpaConsentModal } from "@/components/pdpa-consent-modal";

export const instant = false;

async function MemberShell({ children }: { children: React.ReactNode }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: consent }] = await Promise.all([
    sb.from("profiles").select("role").eq("id", user.id).single(),
    sb.from("pdpa_consents").select("id").eq("user_id", user.id).eq("policy_version", "1.0").maybeSingle(),
  ]);

  const isStaff = !!profile && ["owner", "finance", "coach"].includes(profile.role);

  return (
    <div className="min-h-dvh bg-surface pb-24">
      <MemberHeader isStaff={isStaff} />
      <div className="mx-auto w-full max-w-md">{children}</div>
      <BottomNav />
      {!consent && <PdpaConsentModal />}
    </div>
  );
}

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface p-6 text-center text-muted">กำลังโหลด...</div>}>
      <MemberShell>{children}</MemberShell>
    </Suspense>
  );
}
