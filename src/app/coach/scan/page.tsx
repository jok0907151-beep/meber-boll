import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { QrScanner } from "./qr-scanner";

export const instant = false;

async function ScanContent() {
  const { sb } = await requireRole(["owner", "finance", "coach"]);
  const [{ data: events }, { data: members }] = await Promise.all([
    sb.from("events").select("id, title, start_at").order("start_at", { ascending: false }).limit(20),
    sb.from("profiles").select("id, full_name, age_group").order("full_name"),
  ]);

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-ink">โค้ชสแกน QR เช็กชื่อ</h1>
        <Link href="/admin" className="text-sm font-bold text-secondary">หลังบ้าน →</Link>
      </div>
      <QrScanner events={events ?? []} members={members ?? []} />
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
