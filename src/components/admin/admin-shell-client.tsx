"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, PanelLeftClose, PanelLeftOpen, QrCode, Tablet, X } from "lucide-react";
import { AdminSidebar } from "./admin-sidebar";
import type { ClubRole } from "./nav-items";

export function AdminShellClient({ role, children }: { role: ClubRole; children: React.ReactNode }) {
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh bg-surface md:flex">
      {/* Desktop / Tablet Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200 bg-white transition-all duration-300 ease-out md:block ${
          desktopOpen ? "w-64" : "w-0 overflow-hidden border-r-0"
        }`}
      >
        <div className="sticky top-0 h-dvh w-64 overflow-y-auto">
          <AdminSidebar role={role} />
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      <div
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-300 ${
          mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        />
        <div
          className={`relative z-10 flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto rounded-r-3xl bg-white shadow-2xl transition-transform duration-300 ease-out ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="ปิดเมนู"
            className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
          <AdminSidebar role={role} onNavigate={() => setMobileOpen(false)} />
        </div>
      </div>

      {/* Main Content Area + Top Bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur">
          <div className="flex items-center gap-2">
            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="เปิดแถบเมนู"
              className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-ink transition hover:bg-slate-50 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop / Tablet Sidebar Toggle */}
            <button
              type="button"
              onClick={() => setDesktopOpen((v) => !v)}
              aria-label={desktopOpen ? "ซ่อนแถบเมนู" : "แสดงแถบเมนู"}
              className="hidden h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-ink transition hover:bg-slate-50 md:inline-flex"
            >
              {desktopOpen ? <PanelLeftClose className="h-4 w-4 text-muted" /> : <PanelLeftOpen className="h-4 w-4 text-primary" />}
              <span>{desktopOpen ? "ซ่อนแถบเมนู" : "แสดงแถบเมนู"}</span>
            </button>

            <span className="text-sm font-bold text-ink md:hidden">คลองเรียน เอฟซี</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/coach/scan"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent-green px-3 text-xs font-bold text-primary-dark transition hover:bg-green-200"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">สแกน QR</span>
            </Link>
            <Link
              href="/kiosk"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent-blue px-3 text-xs font-bold text-secondary transition hover:bg-blue-200"
            >
              <Tablet className="h-4 w-4" />
              <span className="hidden sm:inline">แท็บเล็ตสนาม</span>
            </Link>
          </div>
        </header>

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
