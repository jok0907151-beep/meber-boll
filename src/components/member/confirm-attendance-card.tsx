"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";

type PendingItem = { id: number; eventTitle: string; checkedAt: string };

export function ConfirmAttendanceCard({ items }: { items: PendingItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  if (items.length === 0) return null;

  async function respond(attendanceId: number, accept: boolean) {
    setBusyId(attendanceId);
    await fetch("/api/member/confirm-attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attendanceId, accept }),
    });
    setBusyId(null);
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm font-bold text-amber-900">🔔 มีรายการเช็กชื่อรอคุณอนุญาต ({items.length})</p>
      <p className="text-xs text-amber-800">แอดมิน/โค้ชกดเช็กชื่อให้คุณ กรุณายืนยันว่าคุณมาซ้อมจริง</p>
      {items.map((item) => (
        <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl bg-white p-3">
          <div>
            <p className="text-sm font-bold text-ink">{item.eventTitle}</p>
            <p className="text-xs text-muted">{new Date(item.checkedAt).toLocaleString("th-TH")}</p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={busyId === item.id}
              onClick={() => respond(item.id, true)}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              มาจริง
            </button>
            <button
              type="button"
              disabled={busyId === item.id}
              onClick={() => respond(item.id, false)}
              className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-danger disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              ไม่ได้มา
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
