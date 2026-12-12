"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function PdpaConsentModal() {
  const router = useRouter();
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  if (done) return null;

  async function accept() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/pdpa/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policyVersion: "1.0", consentMarketing: marketing }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setErr(j.error || "บันทึกความยินยอมไม่สำเร็จ");
        setBusy(false);
        return;
      }
      setDone(true);
      router.refresh();
    } catch {
      setErr("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
        <p className="text-xs font-bold text-primary">พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)</p>
        <h2 className="mt-1 text-xl font-bold text-ink">ขอความยินยอมการใช้ข้อมูลสมาชิก</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          ชมรมฟุตบอล คลองเรียน เอฟซี ใช้ข้อมูลของคุณเพื่อจัดการบัตรสมาชิก ตรวจสอบสลิปค่าบำรุง
          และแจ้งตารางซ้อม กรณีเยาวชนต้องได้รับความยินยอมจากผู้ปกครอง
        </p>
        <Link href="/privacy" className="mt-2 inline-block text-sm font-bold text-secondary underline">
          อ่านนโยบายความเป็นส่วนตัวฉบับเต็ม
        </Link>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl bg-surface p-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span>ยินยอมรับข่าวสารกิจกรรม/โปรโมชันเพิ่มเติมจากชมรม (ไม่บังคับ)</span>
        </label>

        {err && <p className="mt-2 text-sm text-danger">{err}</p>}

        <button
          type="button"
          disabled={busy}
          onClick={accept}
          className="mt-4 min-h-12 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-50"
        >
          {busy ? "กำลังบันทึก..." : "ยินยอมและดำเนินการต่อ"}
        </button>
      </div>
    </div>
  );
}
