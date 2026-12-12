"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CheckCircle2 } from "lucide-react";

type EventOpt = { id: number; title: string; start_at: string };
type MemberOpt = { id: string; full_name: string; age_group: string | null };

export function QrScanner({ events, members }: { events: EventOpt[]; members: MemberOpt[] }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? 0);
  const [scanning, setScanning] = useState(false);
  const [manualId, setManualId] = useState("");
  const [result, setResult] = useState<{ name: string; age: string | null; active: boolean } | null>(null);
  const [err, setErr] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastScanRef = useRef<{ id: string; at: number }>({ id: "", at: 0 });

  async function checkIn(memberId: string) {
    if (!eventId) return;
    setErr("");
    const res = await fetch("/api/coach/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: eventId, member_id: memberId }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(j.error || "เช็กชื่อไม่สำเร็จ");
      return;
    }
    setResult({ name: j.member.fullName, age: j.member.ageGroup, active: j.member.active });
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
        <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-accent-green p-4">
          <CheckCircle2 className="h-8 w-8 shrink-0 text-primary-dark" />
          <div>
            <p className="font-bold text-primary-dark">เช็กชื่อสำเร็จ: {result.name}</p>
            <p className="text-xs text-ink">
              รุ่น {result.age ?? "-"} · สถานะสมาชิก: {result.active ? "ใช้งานอยู่ ✅" : "หมดอายุ ⚠️"}
            </p>
          </div>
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
            onClick={() => checkIn(manualId)}
            className="min-h-11 rounded-xl bg-secondary px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            เช็กชื่อ
          </button>
        </div>
      </div>
    </div>
  );
}
