"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type EventRow = {
  id: number;
  title: string;
  start_at: string;
  location: string | null;
  billing_mode: string | null;
  member_fee: number | null;
  club_subsidy_per_person: number | null;
  club_budget_total: number | null;
  reg_open_at: string | null;
  reg_close_at: string | null;
  is_cancelled: boolean | null;
  sponsors: string[] | null;
};

type RsvpRow = {
  event_id: string;
  status: "accepted" | "declined";
  note: string | null;
  shirt_size: string | null;
  shirt_number: string | null;
  sponsor_name: string | null;
  payment_status: string | null;
};

const SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];

export default function MemberActivitiesPage() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [hasMonthly, setHasMonthly] = useState(false);
  const [isGoalkeeper, setIsGoalkeeper] = useState(false);
  const [noteByEvent, setNoteByEvent] = useState<Record<number, string>>({});
  const [sizeByEvent, setSizeByEvent] = useState<Record<number, string>>({});
  const [numByEvent, setNumByEvent] = useState<Record<number, string>>({});
  const [sponsorByEvent, setSponsorByEvent] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");

  async function load() {
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    setUserId(user?.id ?? null);
    const [{ data: ev }, { data: rv }, { data: ms }, { data: prof }] = await Promise.all([
      sb
        .from("events")
        .select("id, title, start_at, location, billing_mode, member_fee, club_subsidy_per_person, club_budget_total, reg_open_at, reg_close_at, is_cancelled, sponsors")
        .order("start_at", { ascending: false })
        .limit(25),
      user
        ? sb.from("event_rsvps").select("event_id, status, note, shirt_size, shirt_number, sponsor_name, payment_status").eq("member_id", user.id)
        : Promise.resolve({ data: [] }),
      user
        ? sb.from("memberships").select("end_date").eq("member_id", user.id).eq("status", "active").order("end_date", { ascending: false }).limit(1).maybeSingle()
        : Promise.resolve({ data: null }),
      user
        ? sb.from("profiles").select("is_goalkeeper").eq("id", user.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    setEvents((ev as EventRow[]) ?? []);
    setRsvps((rv as RsvpRow[]) ?? []);
    setHasMonthly(Boolean(ms?.end_date && new Date(ms.end_date) >= new Date()));
    setIsGoalkeeper(Boolean(prof?.is_goalkeeper));
  }

  useEffect(() => { load(); }, []);

  async function respond(ev: EventRow, status: "accepted" | "declined") {
    if (!userId) return;
    setMsg("");
    const sb = createClient();
    const isFree = ev.billing_mode === "free_club_budget" || ev.billing_mode === "club_tournament" || isGoalkeeper;
    const monthlyCovered = ev.billing_mode === "daily_or_monthly" && hasMonthly;
    const amountDue = status === "declined" || isFree || monthlyCovered ? 0 : Number(ev.member_fee ?? 0);
    const paymentStatus = isFree ? "free" : monthlyCovered ? "monthly_covered" : "unpaid";

    const mine = rsvps.find((r) => r.event_id === String(ev.id));
    const { error } = await sb.from("event_rsvps").upsert(
      {
        event_id: String(ev.id),
        member_id: userId,
        status,
        note: (noteByEvent[ev.id] ?? mine?.note) || null,
        shirt_size: (sizeByEvent[ev.id] ?? mine?.shirt_size) || null,
        shirt_number: (numByEvent[ev.id] ?? mine?.shirt_number) || null,
        sponsor_name: (sponsorByEvent[ev.id] ?? mine?.sponsor_name) || null,
        amount_due: amountDue,
        payment_status: paymentStatus,
        responded_at: new Date().toISOString(),
      },
      { onConflict: "event_id,member_id" }
    );
    if (error) return setMsg(error.message);
    setMsg(status === "accepted" ? "บันทึกการลงสมัคร/ยอมรับกิจกรรมเรียบร้อย!" : "บันทึก: ปฏิเสธ/ไม่ร่วมกิจกรรมแล้ว");
    load();
  }

  const nowMs = Date.now();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <div>
        <h1 className="text-xl font-bold">กิจกรรมชมรม & สมัครทำเสื้อ</h1>
        <p className="text-xs text-muted">
          สิทธิ์ของคุณ: {hasMonthly ? "✅ แพ็กเกจรายเดือน (เหมา)" : "รายครั้ง/รายวัน"} {isGoalkeeper ? " · 🧤 ผู้รักษาประตูฟรี" : ""}
        </p>
      </div>
      {msg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">{msg}</p>}

      <div className="space-y-3">
        {events.map((ev) => {
          const mine = rsvps.find((r) => r.event_id === String(ev.id));
          const notYetOpen = ev.reg_open_at ? nowMs < new Date(ev.reg_open_at).getTime() : false;
          const closed = ev.reg_close_at ? nowMs > new Date(ev.reg_close_at).getTime() : false;
          const locked = !!ev.is_cancelled || notYetOpen || closed;
          const sponsors = Array.isArray(ev.sponsors) ? ev.sponsors : [];

          let feeLabel = "";
          if (ev.billing_mode === "free_club_budget" || ev.billing_mode === "club_tournament") {
            feeLabel = `ฟรีสมาชิก (ใช้งบชมรม${ev.club_budget_total ? ` ฿${Number(ev.club_budget_total).toLocaleString("th-TH")}` : ""})`;
          } else if (ev.billing_mode === "shirt_copay") {
            feeLabel = `สมาชิกจ่าย ฿${Number(ev.member_fee ?? 100)} + ชมรมสมทบ ฿${Number(ev.club_subsidy_per_person ?? 200)}/คน`;
          } else if (hasMonthly) {
            feeLabel = "เหมาจ่ายรายเดือนแล้ว (ไม่ต้องจ่ายเพิ่ม ✓)";
          } else if (isGoalkeeper) {
            feeLabel = "ผู้รักษาประตู (ฟรี ✓)";
          } else {
            feeLabel = `รายวัน ฿${Number(ev.member_fee || 50)}`;
          }

          return (
            <div key={ev.id} className="space-y-2.5 rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold">{ev.title}</h2>
                  <p className="text-xs text-muted">
                    {new Date(ev.start_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}
                    {ev.location ? ` · ${ev.location}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  {feeLabel}
                </span>
              </div>

              {(ev.reg_open_at || ev.reg_close_at) && (
                <p className="text-[11px] text-secondary">
                  🕒 ช่วงลงทะเบียน: {ev.reg_open_at ? new Date(ev.reg_open_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" }) : "เปิดแล้ว"}
                  {" – "}
                  {ev.reg_close_at ? new Date(ev.reg_close_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" }) : "ไม่จำกัด"}
                  {ev.is_cancelled ? " (ยกเลิกฟรีแล้ว)" : notYetOpen ? " (ยังไม่ถึงเวลาเปิด)" : closed ? " (ปิดรับแล้ว)" : ""}
                </p>
              )}

              {sponsors.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {sponsors.map((sp) => (
                    <span key={sp} className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">⭐ {sp}</span>
                  ))}
                </div>
              )}

              {ev.billing_mode === "shirt_copay" && (
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5">
                  <select
                    value={sizeByEvent[ev.id] ?? mine?.shirt_size ?? "L"}
                    onChange={(e) => setSizeByEvent((p) => ({ ...p, [ev.id]: e.target.value }))}
                    className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  >
                    {SHIRT_SIZES.map((sz) => <option key={sz} value={sz}>ไซส์ {sz}</option>)}
                  </select>
                  <input
                    value={numByEvent[ev.id] ?? mine?.shirt_number ?? ""}
                    onChange={(e) => setNumByEvent((p) => ({ ...p, [ev.id]: e.target.value }))}
                    placeholder="เบอร์เสื้อ"
                    className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  />
                  <input
                    value={sponsorByEvent[ev.id] ?? mine?.sponsor_name ?? ""}
                    onChange={(e) => setSponsorByEvent((p) => ({ ...p, [ev.id]: e.target.value }))}
                    placeholder="สปอนเซอร์ (ถ้ามี)"
                    className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  />
                </div>
              )}

              <input
                value={noteByEvent[ev.id] ?? mine?.note ?? ""}
                onChange={(e) => setNoteByEvent((p) => ({ ...p, [ev.id]: e.target.value }))}
                placeholder="ช่วยลงข้อมูลเพิ่มเติม / หมายเหตุ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => respond(ev, "accepted")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold disabled:opacity-50 ${mine?.status === "accepted" ? "bg-primary text-white" : "bg-emerald-50 text-emerald-700"}`}
                >
                  {locked ? "ปิดรับลงทะเบียน" : "✓ ยอมรับ / ลงสมัคร"}
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => respond(ev, "declined")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold disabled:opacity-50 ${mine?.status === "declined" ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-700"}`}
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
