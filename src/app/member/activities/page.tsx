"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type EventRow = { id: number; title: string; start_at: string; location: string | null };
type RsvpRow = { event_id: string; status: "accepted" | "declined"; note: string | null };

export default function MemberActivitiesPage() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [noteByEvent, setNoteByEvent] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");

  async function load() {
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    setUserId(user?.id ?? null);
    const [{ data: ev }, { data: rv }] = await Promise.all([
      sb.from("events").select("id, title, start_at, location").order("start_at", { ascending: false }).limit(20),
      user ? sb.from("event_rsvps").select("event_id, status, note").eq("member_id", user.id) : Promise.resolve({ data: [] }),
    ]);
    setEvents((ev as EventRow[]) ?? []);
    setRsvps((rv as RsvpRow[]) ?? []);
  }

  useEffect(() => { load(); }, []);

  async function respond(eventId: number, status: "accepted" | "declined") {
    if (!userId) return;
    setMsg("");
    const sb = createClient();
    const { error } = await sb.from("event_rsvps").upsert(
      { event_id: String(eventId), member_id: userId, status, note: noteByEvent[eventId] || null, responded_at: new Date().toISOString() },
      { onConflict: "event_id,member_id" }
    );
    if (error) return setMsg(error.message);
    setMsg(status === "accepted" ? "บันทึก: ยอมรับเข้าร่วม/จ่ายกิจกรรมแล้ว" : "บันทึก: ปฏิเสธ/ไม่รับกิจกรรมแล้ว");
    load();
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-bold">กิจกรรมชมรม (ยอมรับ / ปฏิเสธ & ช่วยลงข้อมูล)</h1>
      {msg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">{msg}</p>}
      <div className="space-y-3">
        {events.map((ev) => {
          const mine = rsvps.find((r) => r.event_id === String(ev.id));
          return (
            <div key={ev.id} className="space-y-2 rounded-2xl bg-white p-4 shadow-sm">
              <div>
                <h2 className="font-bold">{ev.title}</h2>
                <p className="text-xs text-muted">
                  {new Date(ev.start_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}
                  {ev.location ? ` · ${ev.location}` : ""}
                </p>
              </div>
              <input
                value={noteByEvent[ev.id] ?? mine?.note ?? ""}
                onChange={(e) => setNoteByEvent((p) => ({ ...p, [ev.id]: e.target.value }))}
                placeholder="ช่วยลงข้อมูลเพิ่มเติม / ไซส์เสื้อ / หมายเหตุ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => respond(ev.id, "accepted")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold ${mine?.status === "accepted" ? "bg-primary text-white" : "bg-emerald-50 text-emerald-700"}`}
                >
                  ✓ ยอมรับ / เข้าร่วม
                </button>
                <button
                  type="button"
                  onClick={() => respond(ev.id, "declined")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold ${mine?.status === "declined" ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-700"}`}
                >
                  ✕ ไม่รับ / ปฏิเสธ
                </button>
              </div>
            </div>
          );
        })}
        {events.length === 0 && <p className="text-sm text-muted">ยังไม่มีกิจกรรมที่เปิดให้ตอบรับ</p>}
      </div>
    </main>
  );
}
