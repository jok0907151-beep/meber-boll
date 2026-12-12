"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { QRCodeSVG } from "qrcode.react";
import { Camera, CheckCircle2, QrCode } from "lucide-react";

type EventOpt = { id: number; title: string; start_at: string };
type MemberOpt = { id: string; full_name: string; age_group: string | null };

export function QrScanner({
  events,
  members,
  fieldPayEnabled,
  dropinPrice,
  appUrl,
}: {
  events: EventOpt[];
  members: MemberOpt[];
  fieldPayEnabled: boolean;
  dropinPrice: number;
  appUrl: string;
}) {
  const [eventId, setEventId] = useState(events[0]?.id ?? 0);
  const [scanning, setScanning] = useState(false);
  const [showEventQr, setShowEventQr] = useState(false);
  const [manualId, setManualId] = useState("");
  const [result, setResult] = useState<{ id: string; name: string; age: string | null; active: boolean; pendingConfirm?: boolean } | null>(null);
  const [qrPay, setQrPay] = useState<{ invoiceId: number; uniqueAmount: number; payload: string } | null>(null);
  const [payMsg, setPayMsg] = useState("");
  const [busyPay, setBusyPay] = useState(false);
  const [err, setErr] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastScanRef = useRef<{ id: string; at: number }>({ id: "", at: 0 });

  async function checkIn(memberId: string, mode: "qr" | "manual" = "qr") {
    if (!eventId) return;
    setErr("");
    setQrPay(null);
    setPayMsg("");
    const res = await fetch("/api/coach/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: eventId, member_id: memberId, mode }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(j.error || "เช็กชื่อไม่สำเร็จ");
      return;
    }
    setResult({
      id: j.member.id,
      name: j.member.fullName,
      age: j.member.ageGroup,
      active: j.member.active,
      pendingConfirm: j.pendingConfirm,
    });
  }

  async function collectFieldPay(method: "cash" | "promptpay" | "confirm_qr", invoiceId?: number) {
    if (!result) return;
    setBusyPay(true);
    setErr("");
    const res = await fetch("/api/coach/dropin-pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member_id: result.id, event_id: eventId, method, invoice_id: invoiceId }),
    });
    const j = await res.json().catch(() => ({}));
    setBusyPay(false);
    if (!res.ok) {
      setErr(j.error || "เก็บเงินไม่สำเร็จ");
      return;
    }
    if (method === "promptpay") {
      setQrPay({ invoiceId: j.invoiceId, uniqueAmount: j.uniqueAmount, payload: j.payload });
    } else {
      setQrPay(null);
      setResult({ ...result, active: true });
      setPayMsg(`รับเงิน ฿${Number(j.amount).toFixed(2)} และต่ออายุรายครั้งเรียบร้อย ✅`);
    }
  }

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const tick = () => {
          const v = videoRef.current;
          if (v && v.readyState === v.HAVE_ENOUGH_DATA && ctx) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(img.data, img.width, img.height);
            if (code?.data) {
              const now = Date.now();
              if (code.data !== lastScanRef.current.id || now - lastScanRef.current.at > 3000) {
                lastScanRef.current = { id: code.data, at: now };
                void checkIn(code.data);
              }
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        setErr("ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการใช้กล้อง");
        setScanning(false);
      }
    }
    void startCamera();
    return () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning, eventId]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label className="mb-1 block text-xs font-bold text-muted">เลือกกิจกรรมที่เช็กชื่อ</label>
        <select
          value={eventId}
          onChange={(e) => setEventId(Number(e.target.value))}
          className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
        >
          {events.length === 0 && <option value={0}>ยังไม่มีกิจกรรม</option>}
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title} ({new Date(ev.start_at).toLocaleDateString("th-TH")})
            </option>
          ))}
        </select>

        {eventId > 0 && (
          <button
            type="button"
            onClick={() => setShowEventQr((v) => !v)}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-secondary hover:underline"
          >
            <QrCode className="h-4 w-4" />
            {showEventQr ? "ซ่อนป้าย QR เช็กชื่อด้วยตัวเอง" : "แสดง QR ให้สมาชิกสแกนเช็กชื่อเองหน้าสนาม"}
          </button>
        )}

        {showEventQr && eventId > 0 && (
          <div className="mt-3 rounded-2xl border border-secondary/20 bg-accent-blue/30 p-4 text-center">
            <p className="mb-2 text-xs font-bold text-secondary">ให้สมาชิกใช้มือถือสแกน QR นี้เพื่อเช็กชื่อเอง</p>
            <div className="mx-auto w-fit rounded-xl bg-white p-3">
              <QRCodeSVG value={`${appUrl}/member/self-checkin?event=${eventId}`} size={160} />
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 text-center shadow-sm">
        {scanning ? (
          <div className="space-y-3">
            <video ref={videoRef} playsInline muted className="mx-auto w-full max-w-sm rounded-2xl bg-black" />
            <button
              type="button"
              onClick={() => setScanning(false)}
              className="min-h-11 w-full rounded-xl bg-slate-100 font-bold text-ink"
            >
              ปิดกล้อง
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!eventId}
            onClick={() => setScanning(true)}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-bold text-white disabled:opacity-50"
          >
            <Camera className="h-5 w-5" />
            เปิดกล้องสแกนบัตร QR สมาชิก
          </button>
        )}
      </div>

      {result && (
        <div className={`rounded-2xl border p-4 ${result.active ? "border-primary/30 bg-accent-green" : "border-amber-300 bg-amber-50"}`}>
          <div className="flex items-center gap-3">
            <CheckCircle2 className={`h-8 w-8 shrink-0 ${result.active ? "text-primary-dark" : "text-amber-600"}`} />
            <div>
              <p className="font-bold text-ink">
                {result.pendingConfirm ? `⏳ รอสมาชิกกดยืนยัน: ${result.name}` : `เช็กชื่อสำเร็จ: ${result.name}`}
              </p>
              <p className="text-xs text-ink">
                รุ่น {result.age ?? "-"} · สถานะสมาชิก: {result.active ? "ใช้งานอยู่ ✅" : "หมดอายุ / ยังไม่มีแพ็กเกจ ⚠️"}
              </p>
            </div>
          </div>

          {!result.active && fieldPayEnabled && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-amber-200 pt-3">
              <button
                type="button"
                disabled={busyPay}
                onClick={() => collectFieldPay("cash")}
                className="min-h-10 rounded-xl bg-primary px-3 text-xs font-bold text-white disabled:opacity-50"
              >
                💵 เก็บเงินสด ฿{dropinPrice}
              </button>
              <button
                type="button"
                disabled={busyPay}
                onClick={() => collectFieldPay("promptpay")}
                className="min-h-10 rounded-xl bg-secondary px-3 text-xs font-bold text-white disabled:opacity-50"
              >
                📱 เปิด QR PromptPay
              </button>
            </div>
          )}

          {qrPay && (
            <div className="mt-3 rounded-xl bg-white p-4 text-center">
              <p className="text-xs text-muted">ให้สมาชิกสแกนจ่ายยอดนี้</p>
              <p className="text-2xl font-bold text-secondary">฿{qrPay.uniqueAmount.toFixed(2)}</p>
              <div className="mx-auto my-3 w-fit rounded-xl border-2 border-secondary p-2">
                <QRCodeSVG value={qrPay.payload} size={150} />
              </div>
              <button
                type="button"
                disabled={busyPay}
                onClick={() => collectFieldPay("confirm_qr", qrPay.invoiceId)}
                className="min-h-10 w-full rounded-xl bg-primary text-xs font-bold text-white"
              >
                ✅ ยืนยันได้รับเงินโอนแล้ว
              </button>
            </div>
          )}

          {payMsg && <p className="mt-2 text-xs font-bold text-primary-dark">{payMsg}</p>}
        </div>
      )}
      {err && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-danger">{err}</p>}

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="mb-2 text-xs font-bold text-muted">เช็กชื่อแบบเลือกรายชื่อ (กรณีสแกนไม่ได้)</p>
        <div className="flex gap-2">
          <select
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
          >
            <option value="">-- เลือกสมาชิก --</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} {m.age_group ? `(${m.age_group})` : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!manualId || !eventId}
            onClick={() => checkIn(manualId, "manual")}
            className="min-h-11 rounded-xl bg-secondary px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            เช็กชื่อ
          </button>
        </div>
      </div>
    </div>
  );
}
