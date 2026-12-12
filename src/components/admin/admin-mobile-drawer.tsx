"use client";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { AdminSidebar } from "./admin-sidebar";
import type { ClubRole } from "./nav-items";

export function AdminMobileDrawer({ role }: { role: ClubRole }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
      <span className="font-bold text-ink">⚽ หลังบ้าน คลองเรียน เอฟซี</span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="เปิดเมนู"
        className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-ink"
      >
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative z-10 flex h-full w-64 flex-col bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="ปิดเมนู"
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            <AdminSidebar role={role} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
