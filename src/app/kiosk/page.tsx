import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { KioskClient } from "./kiosk-client";

export const instant = false;

async function KioskContent() {
  const { sb } = await requireRole(["owner", "finance", "coach"]);
  const [{ data: flag }, { data: events }, { data: members }] = await Promise.all([
    sb.from("settings").select("value").eq("key", "kiosk_enabled").maybeSingle(),
    sb.from("events").select("id, title, start_at").order("start_at", { ascending: false }).limit(20),
    sb.from("profiles").select("id, full_name, nickname, age_group, checkin_pin").eq("is_active", true).order("full_name"),
  ]);

  const enabled = flag?.value !== false && flag?.value !== "false";

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">⚽ แท็บเล็ตเช็กชื่อหน้าสนาม (Kiosk)</h1>
          <p className="text-xs text-muted">แตะชื่อตัวเอง แล้วกรอก PIN เพื่อเช็กชื่อเข้าซ้อม</p>
        </div>
        <Link href="/coach/scan" className="text-sm font-bold text-secondary hover:underline">
          ← โค้ชสแกน QR
        </Link>
      </div>

      {!enabled ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="font-bold text-ink">โหมดแท็บเล็ตสนามถูกปิดใช้งานอยู่</p>
          <p className="mt-1 text-sm text-muted">Owner สามารถเปิดใช้งานได้ที่หน้า ตั้งค่าระบบ (`/admin/settings`)</p>
        </div>
      ) : (
        <KioskClient
          events={events ?? []}
          members={(members ?? []).map((m) => ({
            id: m.id,
            full_name: m.full_name,
            nickname: m.nickname,
            age_group: m.age_group,
            hasPin: Boolean(m.checkin_pin),
          }))}
        />
      )}
    </main>
  );
}

export default function KioskPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted">กำลังโหลดโหมดแท็บเล็ต...</div>}>
      <KioskContent />
    </Suspense>
  );
}
