import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/member/bottom-nav";
import { MemberHeader } from "@/components/member/member-header";
import { ParentSwitcher } from "@/components/member/parent-switcher";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { PdpaConsentModal } from "@/components/pdpa-consent-modal";
import { getActiveMemberId } from "@/lib/auth/active-member";

export const instant = false;

async function MemberShell({ children }: { children: React.ReactNode }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const activeId = await getActiveMemberId(user.id);
  const [{ data: profile }, { data: kids }, { data: consent }] = await Promise.all([
    sb.from("profiles").select("id, full_name, age_group, role").eq("id", user.id).single(),
    sb.from("profiles").select("id, full_name, age_group").eq("parent_id", user.id).order("created_at"),
    sb.from("pdpa_consents").select("id").eq("user_id", user.id).eq("policy_version", "1.0").maybeSingle(),
  ]);

  const isStaff = !!profile && ["owner", "finance", "coach"].includes(profile.role);
  const switcherOptions = profile
    ? [{ id: profile.id, full_name: profile.full_name, age_group: profile.age_group }, ...(kids ?? [])]
    : [];

  return (
    <div className="min-h-dvh bg-surface pb-24">
      <MemberHeader isStaff={isStaff} />
      <div className="mx-auto w-full max-w-2xl">
        <ParentSwitcher options={switcherOptions} activeId={activeId} />
        <InstallPrompt />
        {children}
      </div>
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
