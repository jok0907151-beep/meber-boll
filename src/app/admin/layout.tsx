import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminShellClient } from "@/components/admin/admin-shell-client";
import type { ClubRole } from "@/components/admin/nav-items";

export const instant = false;

async function AdminShell({ children }: { children: React.ReactNode }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (!me || !["owner", "finance", "coach"].includes(me.role)) {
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
