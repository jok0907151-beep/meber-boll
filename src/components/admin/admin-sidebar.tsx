"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ChevronDown, ChevronRight, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_ITEMS, type AdminNavItem, type ClubRole } from "./nav-items";

const MORE_GROUPS = ["เช็กชื่อ & รายงาน", "บริหารชมรม", "ตั้งค่า & เชื่อมต่อ"] as const;

function isItemActive(pathname: string, item: AdminNavItem) {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(item.href + "/");
}

export function AdminSidebar({ role, onNavigate }: { role: ClubRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  const visible = ADMIN_NAV_ITEMS.filter((i) => i.roles.includes(role as "owner" | "finance" | "coach"));
  const coreItems = visible.filter((i) => i.tier === "core");
  const moreItems = visible.filter((i) => i.tier === "more");

  const activeInMore = moreItems.some((item) => isItemActive(pathname, item));
  const [moreOpen, setMoreOpen] = useState(activeInMore);

  return (
    <div className="flex h-full flex-col justify-between bg-white p-4">
      <div className="space-y-4">
        <Link href="/admin" onClick={onNavigate} className="flex items-center gap-3 px-2 py-1">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary text-lg font-bold text-white shadow-sm">
            KR
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">คลองเรียน เอฟซี</p>
            <p className="text-xs text-muted">โหมดหน้างานจริง</p>
          </div>
        </Link>

        {/* 5 Core Menus */}
        <nav className="space-y-1">
          <p className="mb-1.5 px-3 text-[11px] font-bold tracking-wider text-primary-dark">
            เมนูหลักหน้าสนาม
          </p>
          {coreItems.map((item) => {
            const active = isItemActive(pathname, item);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition",
                  active
                    ? "bg-primary text-white shadow-xs"
                    : "text-ink hover:bg-slate-100"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Collapsible Extra Menus */}
        {moreItems.length > 0 && (
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-muted transition hover:bg-slate-50 hover:text-ink"
            >
              <span>เมนูเพิ่มเติม ({moreItems.length})</span>
              {moreOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>

            {moreOpen && (
              <div className="mt-2 space-y-3">
                {MORE_GROUPS.map((group) => {
                  const groupItems = moreItems.filter((i) => i.group === group);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={group}>
                      <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-muted">
                        {group}
                      </p>
                      <div className="space-y-0.5">
                        {groupItems.map((item) => {
                          const active = isItemActive(pathname, item);
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={onNavigate}
                              className={cn(
                                "flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium transition",
                                active
                                  ? "bg-accent-blue font-bold text-secondary"
                                  : "text-slate-700 hover:bg-slate-100"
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
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 space-y-2">
        {role === "owner" && (
          <Link
            href="/admin/settings"
            onClick={onNavigate}
            className="flex min-h-10 items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-ink transition hover:bg-slate-200"
          >
            <Settings className="h-4 w-4 text-muted" />
            <span>ตั้งค่า PromptPay & ระบบ</span>
          </Link>
        )}
        <Link
          href="/member"
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-ink transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>สลับไปหน้าสมาชิก</span>
        </Link>
      </div>
    </div>
  );
}
