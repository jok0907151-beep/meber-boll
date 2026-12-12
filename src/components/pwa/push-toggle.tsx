"use client";
import { useState } from "react";
import { Bell, BellOff } from "lucide-react";

export function PushToggle() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function enablePush() {
    const pubKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!pubKey) {
      setMsg("ยังไม่ได้ตั้งค่า VAPID Public Key");
      return;
    }
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      setMsg("เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน");
      return;
    }
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setMsg("กรุณาอนุญาตการแจ้งเตือนในการตั้งค่าเบราว์เซอร์");
        setBusy(false);
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: pubKey,
      });
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      setMsg("เปิดรับแจ้งเตือนบนมือถือแล้ว ✅");
    } catch {
      setMsg("ไม่สามารถเปิดแจ้งเตือนได้");
    }
    setBusy(false);
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-ink">แจ้งเตือนบนมือถือ (Web Push)</p>
          <p className="text-xs text-muted">รับแจ้งเตือนข่าวสารและตารางซ้อมแม้ไม่ได้เปิดเว็บ</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={enablePush}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent-blue px-3.5 text-xs font-bold text-secondary"
        >
          {busy ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
          {busy ? "กำลังเปิด..." : "เปิดแจ้งเตือน"}
        </button>
      </div>
      {msg && <p className="mt-2 text-xs font-medium text-primary-dark">{msg}</p>}
    </div>
  );
}
