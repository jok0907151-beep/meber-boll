import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { QrScanner } from "./qr-scanner";

export const instant = false;

async function ScanContent() {
  const { sb } = await requireRole(["owner", "finance", "coach"]);
  const [{ data: events }, { data: members }, { data: flag }, { data: pkg }] = await Promise.all([
    sb.from("events").select("id, title, start_at").order("start_at", { ascending: false }).limit(20),
    sb.from("profiles").select("id, full_name, age_group").eq("is_active", true).order("full_name"),
    sb.from("settings").select("value").eq("key", "coach_field_pay_enabled").maybeSingle(),
    sb.from("packages").select("price").eq("active", true).order("duration_days", { ascending: true }).limit(1).maybeSingle(),
  ]);

  const fieldPayEnabled = flag?.value !== false && flag?.value !== "false";
  const dropinPrice = Number(pkg?.price ?? 50);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://meber-boll.vercel.app";

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-ink">โค้ชสแกน QR เช็กชื่อ</h1>
        <div className="flex gap-3 text-sm font-bold">
          <Link href="/kiosk" className="text-primary-dark hover:underline">โหมดแท็บเล็ต</Link>
          <Link href="/admin" className="text-secondary hover:underline">หลังบ้าน →</Link>
        </div>
      </div>
      <QrScanner
        events={events ?? []}
        members={members ?? []}
        fieldPayEnabled={fieldPayEnabled}
        dropinPrice={dropinPrice}
        appUrl={appUrl}
      />
    </main>
  );
}

export default function CoachScanPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted">กำลังโหลด...</div>}>
      <ScanContent />
    </Suspense>
  );
}
