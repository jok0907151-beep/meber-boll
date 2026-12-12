"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export function SelfCheckinButton({ eventId, active }: { eventId: number; active: boolean }) {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    setBusy(true);
    setErr("");
    const res = await fetch("/api/member/self-checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: eventId }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErr(j.error || "เช็กชื่อไม่สำเร็จ");
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="rounded-2xl bg-accent-green p-5 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-primary-dark" />
        <p className="mt-2 font-bold text-primary-dark">เช็กชื่อเข้าซ้อมเรียบร้อย ✅</p>
        {!active && (
          <Link href="/member" className="mt-3 inline-block rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
            ไปหน้าชำระค่าสมาชิก
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {err && <p className="text-sm font-bold text-danger">{err}</p>}
      <button
        type="button"
        disabled={busy}
        onClick={submit}
        className="min-h-12 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-50"
      >
        {busy ? "กำลังบันทึก..." : "ยืนยันเช็กชื่อเข้าซ้อม"}
      </button>
    </div>
  );
}
