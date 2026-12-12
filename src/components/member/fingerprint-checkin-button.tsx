"use client";
import { useState } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { CheckCircle2, Fingerprint } from "lucide-react";

export function FingerprintCheckinButton({ eventId }: { eventId?: number }) {
  const [busy, setBusy] = useState(false);
  const [doneTitle, setDoneTitle] = useState<string | null>(null);
  const [needSetup, setNeedSetup] = useState(false);
  const [msg, setMsg] = useState("");

  async function scanAndCheckIn() {
    setBusy(true);
    setMsg("");
    try {
      const optRes = await fetch("/api/member/fingerprint-checkin/options", { method: "POST" });
      if (optRes.status === 404) {
        setNeedSetup(true);
        setMsg("ยังไม่ได้ลงทะเบียนสแกนนิ้วบนมือถือเครื่องนี้ กดปุ่มด้านล่างเพื่อผูกครั้งเดียวได้เลยครับ");
        setBusy(false);
        return;
      }
      const { options, challengeId } = await optRes.json();
      const assertion = await startAuthentication({ optionsJSON: options });
      const coords = await new Promise<{ lat?: number; lng?: number }>((resolve) => {
        if (!("geolocation" in navigator)) return resolve({});
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve({}),
          { timeout: 3000 }
        );
      });
      const verRes = await fetch("/api/member/fingerprint-checkin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, response: assertion, eventId, ...coords }),
      });
      const j = await verRes.json().catch(() => ({}));
      if (!verRes.ok) {
        setMsg(j.error || "เช็กชื่อไม่สำเร็จ");
        setBusy(false);
        return;
      }
      setDoneTitle(j.eventTitle || "การฝึกซ้อมวันนี้");
    } catch {
      setMsg("ยกเลิกการสแกน หรืออุปกรณ์ยังไม่รองรับ");
    }
    setBusy(false);
  }

  async function registerFingerprint() {
    setBusy(true);
    setMsg("");
    try {
      const optRes = await fetch("/api/auth/webauthn/register/options", { method: "POST" });
      const { options, challengeId } = await optRes.json();
      const att = await startRegistration({ optionsJSON: options });
      const verRes = await fetch("/api/auth/webauthn/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, response: att, deviceName: "มือถือของฉัน" }),
      });
      if (!verRes.ok) {
        setMsg("ผูกสแกนนิ้วไม่สำเร็จ กรุณาลองใหม่");
      } else {
        setNeedSetup(false);
        setMsg("ผูกสแกนนิ้วสำเร็จ ✅ กดปุ่ม 'สแกนนิ้วเช็กชื่อ' ด้านบนได้เลยครับ");
      }
    } catch {
      setMsg("ยกเลิกการผูกสแกนนิ้ว");
    }
    setBusy(false);
  }

  if (doneTitle) {
    return (
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-primary/30 bg-accent-green p-4">
        <CheckCircle2 className="h-7 w-7 shrink-0 text-primary-dark" />
        <div>
          <p className="text-sm font-bold text-primary-dark">สแกนนิ้วยืนยันเช็กชื่อสำเร็จ ✅</p>
          <p className="text-xs text-ink">กิจกรรม: {doneTitle}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={scanAndCheckIn}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-secondary font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
      >
        <Fingerprint className="h-5 w-5" />
        {busy ? "กำลังสแกน..." : "👆 สแกนนิ้วมือเพื่อเช็กชื่อเข้าซ้อมวันนี้"}
      </button>

      {needSetup && (
        <button
          type="button"
          disabled={busy}
          onClick={registerFingerprint}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-primary bg-white text-sm font-bold text-primary-dark hover:bg-accent-green/30 disabled:opacity-50"
        >
          <Fingerprint className="h-4 w-4" />
          ผูกสแกนนิ้วกับมือถือเครื่องนี้ (ทำครั้งเดียว)
        </button>
      )}

      {msg && <p className="text-center text-xs font-medium text-muted">{msg}</p>}
    </div>
  );
}
