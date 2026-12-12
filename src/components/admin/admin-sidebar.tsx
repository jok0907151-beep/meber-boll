"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_ITEMS, type ClubRole } from "./nav-items";

export function AdminSidebar({ role, onNavigate }: { role: ClubRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  const visible = ADMIN_NAV_ITEMS.filter((i) => i.roles.includes(role as "owner" | "finance" | "coach"));

  return (
    <div className="flex h-full flex-col justify-between bg-white p-4">
      <div>
        <Link href="/admin" onClick={onNavigate} className="mb-5 flex items-center gap-2.5 px-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-lg text-white">⚽</span>
          <div>
            <p className="text-sm font-bold text-ink">คลองเรียน เอฟซี</p>
            <p className="text-xs text-muted">ระบบจัดการชมรม</p>
          </div>
        </Link>
        <nav className="space-y-1">
          {visible.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition",
                  active ? "bg-accent-blue font-bold text-secondary" : "text-ink hover:bg-slate-100"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      <Link
        href="/member"
        onClick={onNavigate}
        className="mt-4 flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-muted hover:bg-slate-50 hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>กลับหน้าสมาชิก</span>
      </Link>
    </div>
  );
}
