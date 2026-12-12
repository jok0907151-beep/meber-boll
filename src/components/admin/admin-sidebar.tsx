"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_ITEMS, type ClubRole } from "./nav-items";

const GROUPS = ["ภาพรวม", "สมาชิก & สายรหัส", "การเงิน & รายงาน", "สนาม & LINE", "ระบบ"] as const;

export function AdminSidebar({ role, onNavigate }: { role: ClubRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  const visible = ADMIN_NAV_ITEMS.filter((i) => i.roles.includes(role as "owner" | "finance" | "coach"));

  return (
    <div className="flex h-full flex-col justify-between bg-white p-4">
      <div className="space-y-4">
        <Link href="/admin" onClick={onNavigate} className="flex items-center gap-3 px-2 py-1">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary text-lg font-bold text-white shadow-sm">
            KR
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">คลองเรียน เอฟซี</p>
            <p className="text-xs text-muted">ระบบจัดการชมรม</p>
          </div>
        </Link>

        <nav className="space-y-4">
          {GROUPS.map((group) => {
            const groupItems = visible.filter((i) => i.group === group);
            if (groupItems.length === 0) return null;
            return (
              <div key={group}>
                <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-muted">
                  {group}
                </p>
                <div className="space-y-1">
                  {groupItems.map((item) => {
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
                          "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition",
                          active
                            ? "bg-accent-blue font-bold text-secondary shadow-xs"
                            : "text-ink hover:bg-slate-100"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      <Link
        href="/member"
        onClick={onNavigate}
        className="mt-6 flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-ink transition hover:bg-slate-50"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>สลับไปหน้าสมาชิก</span>
      </Link>
    </div>
  );
}
