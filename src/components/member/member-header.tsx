"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  Home,
  Image as ImageIcon,
  Megaphone,
  Menu,
  MessageCircle,
  QrCode,
  Shield,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const DRAWER_LINKS = [
  { href: "/member", label: "บัตรสมาชิก & บิลค้าง", icon: Home, exact: true },
  { href: "/member/schedule", label: "ตารางซ้อม & แข่งขัน", icon: Calendar },
  { href: "/member/announcements", label: "ประกาศชมรม", icon: Megaphone },
  { href: "/member/gallery", label: "รูป & วิดีโอกิจกรรม", icon: ImageIcon },
  { href: "/member/self-checkin", label: "สแกนเช็กชื่อด้วยตัวเอง", icon: QrCode },
  { href: "/member/link-line", label: "เชื่อมต่อ LINE OA", icon: MessageCircle },
  { href: "/member/profile", label: "โปรไฟล์ & ผู้ปกครอง", icon: User },
  { href: "/privacy", label: "นโยบายความเป็นส่วนตัว (PDPA)", icon: ShieldCheck },
];

export function MemberHeader({ isStaff }: { isStaff?: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="เปิดเมนูสมาชิก"
              className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-ink transition hover:bg-slate-50"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/member" className="flex items-center gap-2 font-bold text-ink">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-xs font-bold text-white">
                KR
              </span>
              <span>คลองเรียน เอฟซี</span>
            </Link>
          </div>

          {isStaff && (
            <Link
              href="/admin"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent-blue px-3 text-xs font-bold text-secondary transition hover:bg-blue-200"
            >
              <Shield className="h-4 w-4" />
              <span>หลังบ้าน</span>
            </Link>
          )}
        </div>
      </header>

      {/* Slide-out Member Drawer */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs" onClick={() => setOpen(false)} />
        <aside
          className={`relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between overflow-y-auto rounded-r-3xl bg-white p-5 shadow-2xl transition-transform duration-300 ease-out ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div>
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-sm font-bold text-white">
                  KR
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">คลองเรียน เอฟซี</p>
                  <p className="text-xs text-muted">เมนูสมาชิก</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="ปิดเมนู"
                className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="space-y-1">
              {DRAWER_LINKS.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
                      active ? "bg-accent-green font-bold text-primary-dark" : "text-ink hover:bg-slate-100"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {isStaff && (
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="mt-6 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-sm font-bold text-white"
            >
              <Shield className="h-4 w-4" />
              <span>เข้าสู่ระบบหลังบ้าน</span>
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}
