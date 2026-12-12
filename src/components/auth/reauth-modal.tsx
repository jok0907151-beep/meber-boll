"use client";
import { useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import { Fingerprint, X } from "lucide-react";

export function ReauthModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!open) return null;

  async function verify() {
    setBusy(true);
    setErr("");
    try {
      const optRes = await fetch("/api/auth/webauthn/reauth/options", { method: "POST" });
      if (!optRes.ok) {
        const j = await optRes.json().catch(() => ({}));
        setErr(j.error === "NO_PASSKEY" ? "คุณยังไม่ได้ผูก Passkey กรุณาไปผูกที่หน้า /member/profile ก่อน" : "เริ่มต้นยืนยันตัวตนไม่สำเร็จ");
        setBusy(false);
        return;
      }
      const { options, challengeId } = await optRes.json();
      const assertion = await startAuthentication({ optionsJSON: options });
      const verRes = await fetch("/api/auth/webauthn/reauth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, response: assertion }),
      });
      if (!verRes.ok) {
        setErr("ยืนยันตัวตนไม่สำเร็จ");
        setBusy(false);
        return;
      }
      setBusy(false);
      onSuccess();
    } catch {
      setErr("ยกเลิกการสแกนลายนิ้วมือ");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-ink">ยืนยันตัวตนแอดมิน</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-muted">กรุณาสแกนลายนิ้วมือ / Face ID เพื่ออนุมัติรายการทางการเงิน (ใช้ได้นาน 5 นาที)</p>
        {err && <p className="mt-2 text-xs text-danger">{err}</p>}
        <button
          type="button"
          disabled={busy}
          onClick={verify}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-bold text-white disabled:opacity-50"
        >
          <Fingerprint className="h-5 w-5" />
          {busy ? "กำลังตรวจสอบ..." : "สแกนเพื่อยืนยัน"}
        </button>
      </div>
    </div>
  );
}
