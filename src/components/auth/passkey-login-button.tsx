"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { startAuthentication } from "@simplewebauthn/browser";
import { Fingerprint } from "lucide-react";

export function PasskeyLoginButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function loginWithPasskey() {
    setBusy(true);
    setMsg("");
    try {
      const optRes = await fetch("/api/auth/webauthn/login/options", { method: "POST" });
      const { options, challengeId } = await optRes.json();
      const assertion = await startAuthentication({ optionsJSON: options });
      const verRes = await fetch("/api/auth/webauthn/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, response: assertion }),
      });
      if (!verRes.ok) {
        const j = await verRes.json().catch(() => ({}));
        setMsg(j.error || "เข้าสู่ระบบด้วยลายนิ้วมือไม่สำเร็จ");
        setBusy(false);
        return;
      }
      router.push("/member");
      router.refresh();
    } catch {
      setMsg("ยกเลิกการสแกน หรืออุปกรณ์ยังไม่รองรับ Passkey");
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={busy}
        onClick={loginWithPasskey}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-accent-green/40 font-bold text-primary-dark hover:bg-accent-green disabled:opacity-50"
      >
        <Fingerprint className="h-5 w-5" />
        {busy ? "กำลังยืนยันตัวตน..." : "เข้าสู่ระบบด้วยลายนิ้วมือ / Face ID"}
      </button>
      {msg && <p className="mt-2 text-center text-xs text-danger">{msg}</p>}
    </div>
  );
}
