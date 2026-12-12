import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCachedProfile } from "@/lib/supabase/server";
import { AdminShellClient } from "@/components/admin/admin-shell-client";
import type { ClubRole } from "@/components/admin/nav-items";

export const instant = false;

async function AdminShell({ children }: { children: React.ReactNode }) {
  const me = await getCachedProfile();
  if (!me) redirect("/login");

  if (!["owner", "finance", "coach"].includes(me.role)) {
    redirect("/member");
  }

  return <AdminShellClient role={me.role as ClubRole}>{children}</AdminShellClient>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface p-8 text-center text-muted">กำลังโหลดหลังบ้าน...</div>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
