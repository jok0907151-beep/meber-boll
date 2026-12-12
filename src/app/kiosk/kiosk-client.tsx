"use client";
import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Camera, CheckCircle2, KeyRound, Search } from "lucide-react";

type EventOpt = { id: number; title: string; start_at: string };
type MemberOpt = { id: string; full_name: string; nickname: string | null; age_group: string | null; hasPin: boolean };

export function KioskClient({ events, members }: { events: EventOpt[]; members: MemberOpt[] }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? 0);
  const [search, setSearch] = useState("");
  const [ageFilter, setAgeFilter] = useState("all");
  const [picked, setPicked] = useState<MemberOpt | null>(null);
  const [pin, setPin] = useState("");
  const [code10, setCode10] = useState("");
  const [camOpen, setCamOpen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function startCamera() {
    setErr("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      setCamOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 100);
    } catch {
      setErr("ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตสิทธิ์กล้องในเบราว์เซอร์ (HTTPS)");
    }
  }

  function capturePhoto() {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0, 320, 240);
    setPhotoUrl(canvas.toDataURL("image/jpeg", 0.75));
    const stream = videoRef.current.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    setCamOpen(false);
  }
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{
    name: string;
    active: boolean;
    payPrompt: { uniqueAmount: number; payload: string; invoiceId: number } | null;
  } | null>(null);

  const ageGroups = ["all", ...new Set(members.map((m) => m.age_group).filter(Boolean) as string[])];
  const filtered = members.filter((m) => {
    if (ageFilter !== "all" && m.age_group !== ageFilter) return false;
    if (search && !`${m.full_name} ${m.nickname ?? ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  async function submitPin(e?: React.FormEvent) {
    e?.preventDefault();
    if ((!picked && !code10.trim()) || !eventId) return;
    setBusy(true);
    setErr("");
    const res = await fetch("/api/kiosk/checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: eventId, member_id: picked?.id, pin, code10: code10.trim() || undefined, photo_data_url: photoUrl || undefined }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErr(j.error || "เช็กชื่อไม่สำเร็จ");
      return;
    }
    setDone({ name: j.member.fullName, active: j.member.active, payPrompt: j.payPrompt });
    setPicked(null);
    setPin("");
    setCode10("");
    setPhotoUrl(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={eventId}
            onChange={(e) => setEventId(Number(e.target.value))}
            className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm font-bold"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="พิมพ์ชื่อ, ชื่อเล่น หรือรหัส 10 หลัก..."
              className="min-h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={code10}
            onChange={(e) => setCode10(e.target.value)}
            maxLength={10}
            placeholder="กรอกรหัสสมาชิก 10 หลัก (ถ้ามี)"
            className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs"
          />
          {code10.trim().length > 0 && !picked && (
            <button
              type="button"
              disabled={busy}
              onClick={() => submitPin()}
              className="min-h-10 rounded-xl bg-primary px-3 text-xs font-bold text-white disabled:opacity-60"
            >
              เช็กชื่อด้วยรหัส
            </button>
          )}
          <button
            type="button"
            onClick={startCamera}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-xs font-bold text-white"
          >
            <Camera className="h-4 w-4" /> เปิดกล้องถ่ายรูปหน้า
          </button>
          {photoUrl && <span className="text-xs font-bold text-emerald-600">✓ ถ่ายรูปแล้ว</span>}
        </div>
        {camOpen && (
          <div className="mt-3 space-y-2 rounded-xl border border-slate-200 p-3">
            <video ref={videoRef} className="w-full max-w-xs rounded-xl bg-black" muted playsInline />
            <button type="button" onClick={capturePhoto} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
              ถ่ายภาพยืนยันตัวตน
            </button>
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ageGroups.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setAgeFilter(g)}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                ageFilter === g ? "bg-secondary text-white" : "bg-slate-100 text-muted"
              }`}
            >
              {g === "all" ? "ทุกรุ่น" : g}
            </button>
          ))}
        </div>
      </div>

      {done && (
        <div className={`rounded-2xl border p-5 text-center ${done.active ? "border-primary/30 bg-accent-green" : "border-amber-300 bg-amber-50"}`}>
          <CheckCircle2 className={`mx-auto h-10 w-10 ${done.active ? "text-primary-dark" : "text-amber-600"}`} />
          <p className="mt-2 text-lg font-bold text-ink">เช็กชื่อสำเร็จ: {done.name}</p>
          <p className="text-sm text-ink">
            {done.active ? "สมาชิกใช้งานอยู่ ✅ เชิญลงสนามได้เลยครับ" : "⚠️ แพ็กเกจหมดอายุ — กรุณาสแกนจ่ายรายครั้งหรือแจ้งโค้ช"}
          </p>
          {done.payPrompt && (
            <div className="mx-auto mt-3 max-w-xs rounded-2xl bg-white p-4">
              <p className="text-xs text-muted">บิล #{done.payPrompt.invoiceId} · ยอดโอน</p>
              <p className="text-2xl font-bold text-secondary">฿{done.payPrompt.uniqueAmount.toFixed(2)}</p>
              <div className="mx-auto my-2 w-fit rounded-xl border-2 border-secondary p-2">
                <QRCodeSVG value={done.payPrompt.payload} size={150} />
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setDone(null)}
            className="mt-4 min-h-10 rounded-xl bg-primary px-6 text-sm font-bold text-white"
          >
            คนถัดไป →
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {filtered.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setPicked(m);
              setPin("");
              setErr("");
              setDone(null);
            }}
            className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-primary hover:bg-accent-green/20"
          >
            <span className="rounded-full bg-accent-blue px-2 py-0.5 text-xs font-bold text-secondary">
              {m.age_group || "ทั่วไป"}
            </span>
            <p className="mt-2 font-bold text-ink">{m.full_name}</p>
            {m.nickname && <p className="text-xs text-muted">({m.nickname})</p>}
          </button>
        ))}
      </div>

      {picked && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={submitPin} className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
            <KeyRound className="mx-auto h-8 w-8 text-secondary" />
            <h2 className="mt-2 text-lg font-bold text-ink">{picked.full_name}</h2>
            <p className="text-xs text-muted">
              {picked.hasPin ? "กรอกรหัส PIN เช็กชื่อของตนเอง" : "ยังไม่ได้ตั้ง PIN — กดยืนยันเพื่อเช็กชื่อได้เลย"}
            </p>
            {picked.hasPin && (
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="mt-4 min-h-12 w-full rounded-xl border border-slate-200 text-center text-2xl tracking-widest"
              />
            )}
            {err && <p className="mt-2 text-xs font-bold text-danger">{err}</p>}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPicked(null)}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 font-bold text-ink"
              >
                ยกเลิก
              </button>
              <button
                disabled={busy}
                className="min-h-11 flex-1 rounded-xl bg-primary font-bold text-white disabled:opacity-50"
              >
                {busy ? "กำลังเช็ก..." : "ยืนยันเช็กชื่อ"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
