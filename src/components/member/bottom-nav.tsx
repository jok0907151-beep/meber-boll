"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Calendar, ClipboardList, Vote, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/member", label: "หน้าแรก", icon: Home, exact: true },
  { href: "/member/activities", label: "กิจกรรม", icon: ClipboardList },
  { href: "/member/schedule", label: "ตารางซ้อม", icon: Calendar },
  { href: "/member/votes", label: "โหวต", icon: Vote },
  { href: "/member/profile", label: "โปรไฟล์", icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-2xl grid-cols-5 px-1.5 py-1">
        {items.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition",
                active ? "bg-accent-green/80 font-bold text-primary-dark" : "text-muted hover:text-ink"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
