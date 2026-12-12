"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { Fingerprint, Trash2 } from "lucide-react";

type Cred = { id: string; device_name: string | null; created_at: string };

export function PasskeyManager({ credentials }: { credentials: Cred[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function addPasskey() {
    setBusy(true);
    setMsg("");
    try {
      const optRes = await fetch("/api/auth/webauthn/register/options", { method: "POST" });
      const { options, challengeId } = await optRes.json();
      const att = await startRegistration({ optionsJSON: options });
      const verRes = await fetch("/api/auth/webauthn/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId,
          response: att,
          deviceName: navigator.userAgent.includes("iPhone") ? "iPhone" : "อุปกรณ์นี้",
        }),
      });
      if (!verRes.ok) {
        const j = await verRes.json().catch(() => ({}));
        setMsg(j.error || "ลงทะเบียนไม่สำเร็จ");
      } else {
        setMsg("เพิ่มลายนิ้วมือ / Passkey สำเร็จ ✅");
        router.refresh();
      }
    } catch {
      setMsg("ยกเลิกการลงทะเบียน Passkey");
    }
    setBusy(false);
  }

  async function remove(id: string) {
    await fetch(`/api/auth/webauthn/credentials/${encodeURIComponent(id)}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-bold text-ink">ลายนิ้วมือ / Passkey</p>
          <p className="text-xs text-muted">ใช้สแกนนิ้วหรือ Face ID แทนรหัสผ่าน</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={addPasskey}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-white"
        >
          <Fingerprint className="h-4 w-4" />
          {busy ? "กำลังบันทึก..." : "เพิ่มลายนิ้วมือ"}
        </button>
      </div>
      {msg && <p className="mt-2 text-xs font-medium text-primary-dark">{msg}</p>}
      {credentials.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          {credentials.map((c) => (
            <li key={c.id} className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink">{c.device_name || "Passkey"}</span>
              <button type="button" onClick={() => remove(c.id)} className="text-danger hover:underline">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
