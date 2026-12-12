"use client";
import { useState, useTransition } from "react";
import { UploadCloud } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveMediaRecord } from "./actions";

type EventOpt = { id: number; title: string };

export function MediaUploadForm({ events, ageGroups }: { events: EventOpt[]; ageGroups: string[] }) {
  const [title, setTitle] = useState("");
  const [mediaType, setMediaType] = useState<"photo" | "video">("photo");
  const [eventId, setEventId] = useState<string>("");
  const [ageGroup, setAgeGroup] = useState<string>("");
  const [gdriveUrl, setGdriveUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file && !gdriveUrl.trim()) {
      setErr("กรุณาเลือกไฟล์รูป/วิดีโอ หรือวางลิงก์ Google Drive");
      return;
    }
    setErr("");
    setOk("");

    start(async () => {
      try {
        let storagePath: string | null = null;
        let fileSizeBytes = 0;

        if (file) {
          if (file.size > 50 * 1024 * 1024) {
            throw new Error("ไฟล์บนเว็บต้องไม่เกิน 50MB (ถ้าไฟล์ใหญ่แนะนำอัปลง Google Drive แล้วแปะลิงก์ครับ)");
          }
          const sb = createClient();
          const ext = file.name.split(".").pop() || (mediaType === "video" ? "mp4" : "jpg");
          const path = `${mediaType}s/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
          const up = await sb.storage.from("activity-media").upload(path, file);
          if (up.error) throw new Error(up.error.message);
          storagePath = path;
          fileSizeBytes = file.size;
        }

        await saveMediaRecord({
          title: title.trim(),
          mediaType,
          eventId: eventId ? Number(eventId) : null,
          ageGroup: ageGroup || null,
          storagePath,
          gdriveUrl: gdriveUrl.trim() || null,
          fileSizeBytes,
        });

        setTitle("");
        setGdriveUrl("");
        setFile(null);
        setOk("บันทึกสื่อกิจกรรมเรียบร้อย ✅");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ");
      }
    });
  }

  const input = "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm";
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="font-bold text-ink">เพิ่มรูปภาพ / วิดีโอกิจกรรม</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="ชื่อรูป / คลิป เช่น ซ้อมเย็น U12"
          className={`${input} sm:col-span-2`}
        />
        <select value={mediaType} onChange={(e) => setMediaType(e.target.value as "photo" | "video")} className={input}>
          <option value="photo">📷 รูปภาพ</option>
          <option value="video">🎬 วิดีโอ</option>
        </select>
        <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className={input}>
          <option value="">ทุกรุ่นอายุ</option>
          {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select value={eventId} onChange={(e) => setEventId(e.target.value)} className={input}>
          <option value="">-- ไม่ผูกกิจกรรม --</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
        </select>
        <input
          value={gdriveUrl}
          onChange={(e) => setGdriveUrl(e.target.value)}
          placeholder="หรือวางลิงก์ Google Drive โดยตรง (ไม่กินพื้นที่เว็บ)"
          className={input}
        />
      </div>

      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-4 text-sm text-muted hover:border-primary">
        <UploadCloud className="h-5 w-5 text-primary" />
        <span>{file ? `📎 ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)` : "เลือกไฟล์รูปภาพ หรือ วิดีโอ (ไม่เกิน 50MB)"}</span>
        <input type="file" accept="image/*,video/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>

      {err && <p className="text-sm font-bold text-danger">{err}</p>}
      {ok && <p className="text-sm font-bold text-primary-dark">{ok}</p>}

      <button
        disabled={pending}
        className="min-h-11 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-50"
      >
        {pending ? "กำลังอัปโหลด..." : "+ บันทึกลงคลังกิจกรรม"}
      </button>
    </form>
  );
}
