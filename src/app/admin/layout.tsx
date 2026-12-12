import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminMobileDrawer } from "@/components/admin/admin-mobile-drawer";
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

  const role = me.role as ClubRole;
  return (
    <div className="min-h-dvh bg-surface md:flex">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:block">
        <div className="sticky top-0 h-dvh overflow-y-auto">
          <AdminSidebar role={role} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminMobileDrawer role={role} />
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface p-8 text-center text-muted">กำลังโหลดหลังบ้าน...</div>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
