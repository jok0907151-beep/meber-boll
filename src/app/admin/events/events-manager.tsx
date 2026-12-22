"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Copy, Edit3, ExternalLink, History, LayoutGrid, MessageCircle, Plus, Ban, Receipt, Trash2, UserPlus } from "lucide-react";
import { cancelEventFree, cloneEvent, createEvent, createInvoicesForEvent, deleteEvent, updateEvent, type BillingMode } from "./actions";
import { MatrixCalendar } from "./matrix-calendar";

export type EventItem = {
  id: number;
  type: "training" | "match" | "activity";
  title: string;
  description: string | null;
  start_at: string;
  end_at: string | null;
  location: string;
  age_group: string | null;
  created_at: string;
  billing_mode: BillingMode;
  member_fee: number;
  club_subsidy_per_person: number;
  club_budget_total: number;
  required_approvals: number;
  reg_open_at: string | null;
  reg_close_at: string | null;
  is_cancelled: boolean;
  sponsors: string[];
  attendanceCount: number;
};

export type EventLogItem = {
  id: number;
  action: string;
  entity_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  at: string;
  actorName: string;
};

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
const DAY_OPTS = [
  { val: 1, label: "จ" },
  { val: 2, label: "อ" },
  { val: 3, label: "พ" },
  { val: 4, label: "พฤ" },
  { val: 5, label: "ศ" },
  { val: 6, label: "ส" },
  { val: 0, label: "อา" },
];

function toBangkokDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

function toBangkokTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" });
}

function calcDurationHours(startIso: string, endIso: string | null) {
  if (!endIso) return 2;
  const hrs = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 3600000;
  return hrs > 0 ? Number(hrs.toFixed(1)) : 2;
}

const ACTION_LABEL: Record<string, string> = {
  create: "สร้างกิจกรรม",
  batch_create: "เปิดรายวันอัตโนมัติ",
  clone: "โคลนกิจกรรม",
  update: "แก้ไข/เปลี่ยนชื่อ",
  cancel_free: "ยกเลิกฟรี (คนไม่ครบ)",
  delete: "ลบกิจกรรม",
};

export function EventsManager({
  events,
  logs,
  ageGroups,
  todayKey,
}: {
  events: EventItem[];
  logs: EventLogItem[];
  ageGroups: string[];
  todayKey: string;
}) {
  const [tab, setTab] = useState<"matrix" | "calendar" | "list" | "history">("matrix");
  const [monthOffset, setMonthOffset] = useState(0);
  const [quickEv, setQuickEv] = useState<EventItem | null>(null);

  // Form states (pre-fillable via Clone or Clicking calendar date)
  const [mode, setMode] = useState<"single" | "daily">("single");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"training" | "match" | "activity">("training");
  const [billingMode, setBillingMode] = useState<BillingMode>("daily_or_monthly");
  const [memberFee, setMemberFee] = useState("50");
  const [clubSubsidyPerPerson, setClubSubsidyPerPerson] = useState("0");
  const [clubBudgetTotal, setClubBudgetTotal] = useState("0");
  const [requiredApprovals, setRequiredApprovals] = useState("0");
  const [regOpenAt, setRegOpenAt] = useState("");
  const [regCloseAt, setRegCloseAt] = useState("");
  const [sponsorsText, setSponsorsText] = useState("");
  const [date, setDate] = useState(todayKey);
  const [endDate, setEndDate] = useState(todayKey);
  const [startTime, setStartTime] = useState("17:30");
  const [durationHours, setDurationHours] = useState("2");
  const [location, setLocation] = useState("สนามคลองเรียน 2");
  const [ageGroup, setAgeGroup] = useState("");
  const [feeMode, setFeeMode] = useState("รายวัน (จ่ายหน้างาน) / เหมา 28–3");
  const [gkFree, setGkFree] = useState(true);
  const [ruleNote, setRuleNote] = useState("แพ้อยู่ ชนะออก");
  const [description, setDescription] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);

  // Edit & Clone Modal states
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [cloning, setCloning] = useState<EventItem | null>(null);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [pending, startTransition] = useTransition();

  // Compute calendar month cells (Mon-start grid)
  const baseDate = new Date(`${todayKey.slice(0, 7)}-01T12:00:00+07:00`);
  const viewMonth = new Date(baseDate.getFullYear(), baseDate.getMonth() + monthOffset, 1, 12, 0, 0);
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDow = (viewMonth.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthTitle = viewMonth.toLocaleDateString("th-TH", { month: "long", year: "numeric" });

  const eventsByDate = new Map<string, EventItem[]>();
  for (const ev of events) {
    const dk = toBangkokDate(ev.start_at);
    const arr = eventsByDate.get(dk) ?? [];
    arr.push(ev);
    eventsByDate.set(dk, arr);
  }

  function applyPreset(preset: "weekday5" | "oct1_free" | "shirt_copay" | "tournament_20k") {
    if (preset === "weekday5") {
      setMode("daily");
      setWeekdays([1, 2, 3, 4, 5]);
      setTitle("เตะบอลประจำสัปดาห์ (จ–ศ)");
      setType("training");
      setBillingMode("daily_or_monthly");
      setMemberFee("50");
      setClubSubsidyPerPerson("0");
      setClubBudgetTotal("0");
      setRequiredApprovals("0");
      setStartTime("17:30");
      setDurationHours("2");
      setFeeMode("รายวัน (จ่ายหน้างาน) / เหมาเดือน (28–3)");
      setGkFree(true);
      setRuleNote("แพ้อยู่ ชนะออก");
    } else if (preset === "oct1_free") {
      setMode("single");
      setTitle("เตะฟุตบอลกิจกรรมชมรม (ฟรี · อนุมัติ 3 คน)");
      setType("activity");
      setBillingMode("free_club_budget");
      setMemberFee("0");
      setClubSubsidyPerPerson("0");
      setClubBudgetTotal("3000");
      setRequiredApprovals("3");
      setStartTime("17:00");
      setDurationHours("3");
      setFeeMode("ฟรีสมาชิก — ใช้เงินชมรม");
      setGkFree(true);
      setRuleNote("ต้องมีกรรมการอนุมัติ 3 คนขึ้นไป");
    } else if (preset === "shirt_copay") {
      setMode("single");
      setTitle("กิจกรรมเตะบอล & สั่งทำเสื้อชมรม");
      setType("activity");
      setBillingMode("shirt_copay");
      setMemberFee("100");
      setClubSubsidyPerPerson("200");
      setClubBudgetTotal("0");
      setRequiredApprovals("0");
      setStartTime("16:30");
      setDurationHours("3");
      setSponsorsText("สปอนเซอร์หลักชมรม");
      setFeeMode("สมาชิก 100 บ. + เบิกชมรมคนละ 200 บ.");
      setGkFree(false);
      setRuleNote("เลือกไซส์เสื้อและเบอร์เสื้อตอนลงสมัคร");
    } else {
      setMode("single");
      setTitle("จัดฟุตบอลชมรม (งบชมรม 20,000 บ.)");
      setType("match");
      setBillingMode("club_tournament");
      setMemberFee("0");
      setClubSubsidyPerPerson("0");
      setClubBudgetTotal("20000");
      setRequiredApprovals("3");
      setStartTime("08:30");
      setDurationHours("8");
      setFeeMode("ไม่เก็บเงินผู้ร่วมงาน — งบชมรม 20,000 บ.");
      setGkFree(true);
      setRuleNote("ลงทะเบียนเช็กจำนวนผู้ร่วมกิจกรรม");
    }
  }

  function copyIntoForm(ev: EventItem) {
    setTitle(`${ev.title} (โคลน)`);
    setType(ev.type);
    setBillingMode(ev.billing_mode);
    setMemberFee(String(ev.member_fee ?? 0));
    setClubSubsidyPerPerson(String(ev.club_subsidy_per_person ?? 0));
    setClubBudgetTotal(String(ev.club_budget_total ?? 0));
    setRequiredApprovals(String(ev.required_approvals ?? 0));
    setSponsorsText((ev.sponsors ?? []).join(", "));
    setDate(todayKey);
    setStartTime(toBangkokTime(ev.start_at));
    setDurationHours(String(calcDurationHours(ev.start_at, ev.end_at)));
    setLocation(ev.location);
    setAgeGroup(ev.age_group ?? "");
    setDescription(ev.description ?? "");
    setMode("single");
    window.scrollTo({ top: 0, behavior: "smooth" });
    setMsg(`คัดลอกข้อมูลจาก "${ev.title}" ลงฟอร์มแล้ว ปรับวันที่/เวลาแล้วกดบันทึกได้เลย`);
  }

  function toggleWeekday(d: number) {
    setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  }

  const filteredEvents = events.filter((ev) => {
    if (!search.trim()) return true;
    return `${ev.title} ${ev.location} ${ev.age_group ?? ""}`.toLowerCase().includes(search.toLowerCase());
  });

  function runAction(fn: (fd: FormData) => Promise<void>, fd: FormData, successMsg: string, onDone?: () => void) {
    setErr("");
    setMsg("");
    startTransition(async () => {
      try {
        await fn(fd);
        setMsg(successMsg);
        onDone?.();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      }
    });
  }

  const todayEvents = events.filter((e) => toBangkokDate(e.start_at) === todayKey && !e.is_cancelled);
  const todayCount = todayEvents.reduce((s, e) => s + e.attendanceCount, 0);
  const expectedTotal = events
    .filter((e) => !e.is_cancelled && !e.title.startsWith("[ยกเลิกฟรี]"))
    .reduce((s, e) => s + e.attendanceCount * (e.member_fee || 0), 0);

  async function copyLineMessage(ev: EventItem) {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://meber-boll.vercel.app";
    const text = [
      `⚽ ${ev.title}`,
      `📅 ${new Date(ev.start_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}`,
      `📍 ${ev.location}`,
      ev.member_fee > 0 ? `💰 ค่าลงสนาม/กิจกรรม: ฿${ev.member_fee} (เหมาเดือน & ประตูฟรี)` : `💰 ฟรี (งบชมรม)`,
      `ลงทะเบียน/เช็กชื่อได้ที่: ${origin}/member/activities`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setMsg("คัดลอกข้อความแจ้งกิจกรรม/เก็บเงินสำหรับส่ง LINE แล้ว ✓");
    } catch {
      setErr("ไม่สามารถคัดลอกข้อความอัตโนมัติได้");
    }
  }

  async function copySignupLink() {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://meber-boll.vercel.app";
    try {
      await navigator.clipboard.writeText(`${origin}/login`);
      setMsg("คัดลอกลิงก์เปิดรับสมัครสมาชิกแล้ว (/login) ส่งเข้ากลุ่ม LINE ได้เลย ✓");
    } catch {
      setErr("ไม่สามารถคัดลอกลิงก์อัตโนมัติได้");
    }
  }

  function handleSelectEmptyCell(dateKey: string, rowKey: string) {
    setDate(dateKey);
    setEndDate(dateKey);
    setMode("single");
    if (rowKey === "match") applyPreset("tournament_20k");
    else if (rowKey === "shirt_copay") applyPreset("shirt_copay");
    else if (rowKey === "club_event") applyPreset("oct1_free");
    else {
      applyPreset("weekday5");
      setMode("single");
    }
    setDate(dateKey);
    setEndDate(dateKey);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setMsg(`เตรียมเปิดกิจกรรมวันที่ ${dateKey} แล้ว กดบันทึกด้านบนได้เลย`);
  }

  return (
    <div className="space-y-5">
      {/* Hotel-style Dark Top KPI Strip + Quick Actions */}
      <section className="rounded-2xl bg-slate-900 p-4 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-300">ชมรมฟุตบอลคลองเรียน เอฟซี · ศูนย์คุมตาราง & เก็บเงิน</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-2xl font-bold text-emerald-400">
                ฿{expectedTotal.toLocaleString("th-TH")}
              </span>
              <span className="text-xs text-slate-300">
                มาวันนี้ <strong className="text-white">{todayCount} คน</strong> · กิจกรรมเปิด <strong className="text-white">{events.filter((e) => !e.is_cancelled).length}</strong> · รอบวันนี้ <strong className="text-white">{todayEvents.length}</strong>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/members/new"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <UserPlus className="h-4 w-4" /> เปิดรับ/เพิ่มสมาชิกใหม่
            </Link>
            <button
              type="button"
              onClick={copySignupLink}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
            >
              <Copy className="h-4 w-4" /> คัดลอกลิงก์สมัคร
            </button>
          </div>
        </div>
      </section>

      {/* Detailed Event Creator */}
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Plus className="h-5 w-5 text-primary" /> เปิดกิจกรรมแบบละเอียด / เปิดรายวัน / โคลน
            </h2>
            <p className="text-xs text-muted">สร้างทีละวัน หรือเปิดต่อเนื่องเป็นรายวัน (เช่น จ–ศ ตลอดเดือน) พร้อมระบุชั่วโมงและกติกา</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => applyPreset("weekday5")} className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
              1. เตะ 5 วัน จ–ศ (รายวัน/เหมา)
            </button>
            <button type="button" onClick={() => applyPreset("oct1_free")} className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100">
              2. งานฟรี + งบชมรม (อนุมัติ 3 คน)
            </button>
            <button type="button" onClick={() => applyPreset("shirt_copay")} className="rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 hover:bg-purple-100">
              3. ทำเสื้อ 100+200 (ไซส์/สปอนเซอร์)
            </button>
            <button type="button" onClick={() => applyPreset("tournament_20k")} className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100">
              4. จัดแข่งชมรม (งบ 20,000 บ.)
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            fd.set("mode", mode);
            for (const w of weekdays) fd.append("weekdays", String(w));
            runAction(createEvent, fd, mode === "daily" ? "เปิดกิจกรรมรายวันสำเร็จ!" : "สร้างกิจกรรมสำเร็จ!", () => setTitle(""));
          }}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${mode === "single" ? "bg-primary text-white" : "bg-slate-100 text-slate-700"}`}
            >
              เปิด 1 วัน
            </button>
            <button
              type="button"
              onClick={() => setMode("daily")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${mode === "daily" ? "bg-primary text-white" : "bg-slate-100 text-slate-700"}`}
            >
              เปิดรายวันต่อเนื่อง (หลายวันรวด)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="ชื่อกิจกรรม เช่น ซ้อมเย็น / ฟุตบอลอาวุโส"
              className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-2"
            />
            <select name="type" value={type} onChange={(e) => setType(e.target.value as "training" | "match" | "activity")} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
              <option value="training">ฝึกซ้อม / เตะประจำวัน</option>
              <option value="match">แข่งขัน / ทัวร์นาเมนต์</option>
              <option value="activity">กิจกรรมชมรม / ทำเสื้อ</option>
            </select>
            <select name="ageGroup" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
              <option value="">ทุกรุ่นอายุ</option>
              {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted">{mode === "daily" ? "ตั้งแต่วันที่" : "วันที่จัดกิจกรรม"}</label>
              <input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
            </div>

            {mode === "daily" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted">ถึงวันที่ (สูงสุด 60 วัน)</label>
                <input name="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted">เวลาเริ่ม</label>
              <input name="startTime" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted">เล่นวันละกี่ชั่วโมง</label>
              <input name="durationHours" type="number" step="0.5" min="0.5" max="12" value={durationHours} onChange={(e) => setDurationHours(e.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
            </div>

            <div className={mode === "daily" ? "sm:col-span-4" : "sm:col-span-1"}>
              <label className="mb-1 block text-[11px] font-medium text-muted">สถานที่</label>
              <input name="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="สถานที่" className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
            </div>
          </div>

          {mode === "daily" && (
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="mb-2 text-xs font-bold text-slate-700">เลือกวันในสัปดาห์ที่เปิด:</p>
              <div className="flex flex-wrap gap-1.5">
                {DAY_OPTS.map((d) => (
                  <button
                    key={d.val}
                    type="button"
                    onClick={() => toggleWeekday(d.val)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${weekdays.includes(d.val) ? "bg-primary text-white" : "bg-white text-slate-600 border border-slate-200"}`}
                  >
                    วัน{d.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">โหมดการเก็บเงิน / งบชมรม</label>
              <select name="billingMode" value={billingMode} onChange={(e) => setBillingMode(e.target.value as BillingMode)} className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs">
                <option value="daily_or_monthly">1. รายวัน / เช็กสิทธิ์เหมาเดือน (28–3)</option>
                <option value="free_club_budget">2. ฟรีสมาชิก — ใช้งบชมรม (อนุมัติ 3 คน)</option>
                <option value="shirt_copay">3. ทำเสื้อ (สมาชิกจ่าย + ชมรมสมทบ)</option>
                <option value="club_tournament">4. จัดแข่งชมรม — งบชมรมเต็มจำนวน</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">เก็บสมาชิก/คน (บาท)</label>
              <input name="memberFee" type="number" min="0" value={memberFee} onChange={(e) => setMemberFee(e.target.value)} className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">ชมรมสมทบ/คน (เช่น 200)</label>
              <input name="clubSubsidyPerPerson" type="number" min="0" value={clubSubsidyPerPerson} onChange={(e) => setClubSubsidyPerPerson(e.target.value)} className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">งบชมรมรวม (เช่น 20000)</label>
              <input name="clubBudgetTotal" type="number" min="0" value={clubBudgetTotal} onChange={(e) => setClubBudgetTotal(e.target.value)} className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">จำนวนคนอนุมัติขั้นต่ำ (เช่น 3)</label>
              <input name="requiredApprovals" type="number" min="0" max="10" value={requiredApprovals} onChange={(e) => setRequiredApprovals(e.target.value)} className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">สปอนเซอร์ (คั่นด้วย ,)</label>
              <input name="sponsors" value={sponsorsText} onChange={(e) => setSponsorsText(e.target.value)} placeholder="เช่น ร้าน ก., บริษัท ข." className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">เปิดลงทะเบียน/สแกน QR ตั้งแต่</label>
              <input name="regOpenAt" type="datetime-local" value={regOpenAt} onChange={(e) => setRegOpenAt(e.target.value)} className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">ปิดรับลงทะเบียน/สแกน QR ถึง</label>
              <input name="regCloseAt" type="datetime-local" value={regCloseAt} onChange={(e) => setRegCloseAt(e.target.value)} className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input name="feeMode" value={feeMode} onChange={(e) => setFeeMode(e.target.value)} placeholder="เงื่อนไขค่าใช้จ่าย" className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs" />
            <input name="ruleNote" value={ruleNote} onChange={(e) => setRuleNote(e.target.value)} placeholder="กติกา (เช่น แพ้อยู่ ชนะออก)" className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs" />
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium">
              <input type="checkbox" name="gkFree" checked={gkFree} onChange={(e) => setGkFree(e.target.checked)} />
              ผู้รักษาประตู (ประตู) เล่นฟรี
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input name="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="รายละเอียดเพิ่มเติม / เอกสารเชิญชวน (ถ้ามี)" className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm" />
            <button disabled={pending} className="min-h-11 rounded-xl bg-primary px-6 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-60">
              {pending ? "กำลังบันทึก..." : mode === "daily" ? "+ เปิดกิจกรรมรายวัน" : "+ บันทึกกิจกรรม"}
            </button>
          </div>
        </form>
      </section>

      {msg && <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">{msg}</p>}
      {err && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-bold text-danger">{err}</p>}

      {/* View Switcher Tabs */}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setTab("matrix")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${tab === "matrix" ? "bg-slate-900 text-white" : "bg-white text-slate-700 shadow-sm"}`}>
          <LayoutGrid className="h-4 w-4" /> ตารางเมทริกซ์ (แบบโรงแรม)
        </button>
        <button type="button" onClick={() => setTab("calendar")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${tab === "calendar" ? "bg-slate-900 text-white" : "bg-white text-slate-700 shadow-sm"}`}>
          <CalendarDays className="h-4 w-4" /> ปฏิทินรายเดือน
        </button>
        <button type="button" onClick={() => setTab("list")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${tab === "list" ? "bg-slate-900 text-white" : "bg-white text-slate-700 shadow-sm"}`}>
          <Edit3 className="h-4 w-4" /> รายการทั้งหมด ({events.length})
        </button>
        <button type="button" onClick={() => setTab("history")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${tab === "history" ? "bg-slate-900 text-white" : "bg-white text-slate-700 shadow-sm"}`}>
          <History className="h-4 w-4" /> ประวัติ ({logs.length})
        </button>
      </div>

      {/* Tab 0: Hotel-Style Matrix Calendar */}
      {tab === "matrix" && (
        <MatrixCalendar
          events={events}
          todayKey={todayKey}
          onSelectEmpty={handleSelectEmptyCell}
          onSelectEvent={(ev) => setQuickEv(ev)}
        />
      )}

      {/* Tab 1: Monthly Calendar Table */}
      {tab === "calendar" && (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <button type="button" onClick={() => setMonthOffset((m) => m - 1)} className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-center">
              <h2 className="text-lg font-bold">{monthTitle}</h2>
              <button type="button" onClick={() => setMonthOffset(0)} className="text-xs text-primary hover:underline">กลับเดือนปัจจุบัน</button>
            </div>
            <button type="button" onClick={() => setMonthOffset((m) => m + 1)} className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse table-fixed">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-muted">
                  {WEEKDAYS.map((w) => (
                    <th key={w} className="border border-slate-200 py-2 text-center">วัน{w}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: Math.ceil((firstDow + daysInMonth) / 7) }, (_, weekIdx) => (
                  <tr key={weekIdx}>
                    {Array.from({ length: 7 }, (_, colIdx) => {
                      const dayNum = weekIdx * 7 + colIdx - firstDow + 1;
                      if (dayNum < 1 || dayNum > daysInMonth) {
                        return <td key={colIdx} className="h-24 border border-slate-100 bg-slate-50/40" />;
                      }
                      const dk = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
                      const dayEvents = eventsByDate.get(dk) ?? [];
                      const isToday = dk === todayKey;
                      return (
                        <td key={colIdx} className={`h-24 align-top border border-slate-200 p-1.5 ${isToday ? "bg-emerald-50/40" : ""}`}>
                          <div className="mb-1 flex items-center justify-between">
                            <span className={`text-xs font-bold ${isToday ? "rounded-full bg-primary px-1.5 py-0.5 text-white" : "text-slate-700"}`}>{dayNum}</span>
                            <button
                              type="button"
                              onClick={() => { setDate(dk); setMode("single"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                              title="เพิ่มกิจกรรมวันนี้"
                              className="rounded px-1 text-[10px] font-bold text-primary hover:bg-emerald-50"
                            >
                              + เพิ่ม
                            </button>
                          </div>
                          <div className="space-y-1">
                            {dayEvents.map((ev) => {
                              const canceled = ev.title.startsWith("[ยกเลิกฟรี]");
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() => setEditing(ev)}
                                  className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-bold ${
                                    canceled
                                      ? "bg-slate-200 text-slate-600 line-through"
                                      : ev.type === "match"
                                        ? "bg-blue-100 text-blue-800 hover:bg-blue-200"
                                        : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                  }`}
                                >
                                  {toBangkokTime(ev.start_at)} {ev.title} ({ev.attendanceCount})
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Detailed Table & Actions */}
      {tab === "list" && (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อกิจกรรม, สถานที่, รุ่นอายุ..."
              className="min-h-10 w-full max-w-xs rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-muted">
                <tr>
                  <th className="p-3">วัน-เวลา</th>
                  <th>ชั่วโมง</th>
                  <th>ชื่อกิจกรรม / รายละเอียด</th>
                  <th>รุ่นอายุ</th>
                  <th>สถานที่</th>
                  <th>เช็กชื่อ</th>
                  <th className="pr-3 text-right">จัดการ (แก้ไข/โคลน/ลบ)</th>
                </tr>
              </thead>
              <tbody>
                {!filteredEvents.length && <tr><td colSpan={7} className="p-6 text-center text-muted">ยังไม่มีกิจกรรม</td></tr>}
                {filteredEvents.map((ev) => {
                  const hrs = calcDurationHours(ev.start_at, ev.end_at);
                  const canceled = ev.title.startsWith("[ยกเลิกฟรี]");
                  return (
                    <tr key={ev.id} className="border-t border-slate-100">
                      <td className="p-3 text-xs whitespace-nowrap">
                        {new Date(ev.start_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" })}
                      </td>
                      <td className="text-xs text-muted">{hrs} ชม.</td>
                      <td className="py-2 pr-2">
                        <p className={`font-bold ${canceled ? "text-muted line-through" : "text-ink"}`}>{ev.title}</p>
                        {ev.description && <p className="text-xs text-muted">{ev.description}</p>}
                      </td>
                      <td className="text-xs">{ev.age_group ?? "ทุกรุ่น"}</td>
                      <td className="text-xs">{ev.location}</td>
                      <td className="font-bold text-primary-dark">{ev.attendanceCount} คน</td>
                      <td className="pr-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap justify-end gap-1">
                          <Link href={`/admin/events/${ev.id}`} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
                            <ExternalLink className="h-3 w-3" /> จัดการ/เช็กชื่อ
                          </Link>
                          <button type="button" onClick={() => setEditing(ev)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200">
                            <Edit3 className="h-3 w-3" /> แก้ไข/เปลี่ยนชื่อ
                          </button>
                          <button type="button" onClick={() => setCloning(ev)} className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100">
                            <Copy className="h-3 w-3" /> โคลน
                          </button>
                          <button type="button" onClick={() => copyIntoForm(ev)} className="rounded-lg bg-indigo-50 px-2 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100">
                            ใส่ฟอร์ม
                          </button>
                          {!canceled && (
                            <button
                              type="button"
                              onClick={() => {
                                const fd = new FormData();
                                fd.set("id", String(ev.id));
                                runAction(cancelEventFree, fd, `ยกเลิกฟรี "${ev.title}" แล้ว`);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700"
                            >
                              <Ban className="h-3 w-3" /> ยกเลิกฟรี
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirm(`ยืนยันลบกิจกรรม "${ev.title}"?`)) return;
                              const fd = new FormData();
                              fd.set("id", String(ev.id));
                              runAction(deleteEvent, fd, `ลบ "${ev.title}" แล้ว`);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2 py-1 text-xs font-bold text-danger"
                          >
                            <Trash2 className="h-3 w-3" /> ลบ
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: History Audit Log */}
      {tab === "history" && (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold">ประวัติการสร้าง, โคลน, แก้ไขชื่อ, ยกเลิกฟรี และลบกิจกรรม</h2>
          <div className="space-y-2">
            {logs.length === 0 && <p className="py-4 text-center text-sm text-muted">ยังไม่มีประวัติการทำรายการ</p>}
            {logs.map((l) => (
              <div key={l.id} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">{ACTION_LABEL[l.action] ?? l.action} · โดย {l.actorName}</span>
                  <span className="text-muted">{new Date(l.at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" })}</span>
                </div>
                {l.before?.title && l.after?.title && l.before.title !== l.after.title ? (
                  <p className="mt-1 text-slate-700">เปลี่ยนชื่อ: <span className="line-through text-muted">{String(l.before.title)}</span> → <strong>{String(l.after.title)}</strong></p>
                ) : (
                  <p className="mt-1 text-slate-700">
                    {String(l.after?.title ?? l.before?.title ?? "")}
                    {l.after?.count ? ` (${String(l.after.count)} วัน)` : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Action Sheet Modal (when tapping a block in MatrixCalendar) */}
      {quickEv && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={() => setQuickEv(null)}>
          <div className="w-full max-w-md space-y-4 rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{quickEv.title}</h3>
                <p className="text-xs text-muted">
                  {new Date(quickEv.start_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}
                  {" · "}📍 {quickEv.location} · เช็กชื่อ {quickEv.attendanceCount} คน
                </p>
              </div>
              <button type="button" onClick={() => setQuickEv(null)} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold">ปิด</button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/admin/events/${quickEv.id}`}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-white"
              >
                <ExternalLink className="h-4 w-4" /> เช็กชื่อ / อนุมัติงบ
              </Link>
              <button
                type="button"
                onClick={() => { setEditing(quickEv); setQuickEv(null); }}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white"
              >
                <Edit3 className="h-4 w-4" /> แก้ไข / เปลี่ยนชื่อ
              </button>
              <button
                type="button"
                disabled={pending || quickEv.is_cancelled || quickEv.member_fee <= 0}
                onClick={() => {
                  const fd = new FormData();
                  fd.set("eventId", String(quickEv.id));
                  runAction(createInvoicesForEvent, fd, `ออกบิล PromptPay เรียกเก็บเงิน "${quickEv.title}" เรียบร้อย (ข้ามเหมาเดือน & ประตูฟรี)`, () => setQuickEv(null));
                }}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-700 disabled:opacity-50"
              >
                <Receipt className="h-4 w-4" /> ออกบิลเก็บเงิน
              </button>
              <button
                type="button"
                onClick={() => copyLineMessage(quickEv)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-3 text-xs font-bold text-blue-700"
              >
                <MessageCircle className="h-4 w-4" /> คัดลอกส่ง LINE
              </button>
              <button
                type="button"
                onClick={() => { setCloning(quickEv); setQuickEv(null); }}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700"
              >
                <Copy className="h-4 w-4" /> โคลนไปวันอื่น
              </button>
              <button
                type="button"
                onClick={() => {
                  const fd = new FormData();
                  fd.set("id", String(quickEv.id));
                  runAction(cancelEventFree, fd, `ยกเลิกฟรี "${quickEv.title}" แล้ว`, () => setQuickEv(null));
                }}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-50 px-3 text-xs font-bold text-amber-800"
              >
                <Ban className="h-4 w-4" /> ยกเลิกฟรี
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!confirm(`ยืนยันลบกิจกรรม "${quickEv.title}"?`)) return;
                const fd = new FormData();
                fd.set("id", String(quickEv.id));
                runAction(deleteEvent, fd, `ลบ "${quickEv.title}" แล้ว`, () => setQuickEv(null));
              }}
              className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-red-50 text-xs font-bold text-danger"
            >
              <Trash2 className="h-4 w-4" /> ลบกิจกรรมนี้ถาวร
            </button>
          </div>
        </div>
      )}

      {/* Edit / Rename Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="mb-3 text-lg font-bold">แก้ไข / เปลี่ยนชื่อกิจกรรม</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(updateEvent, fd, "บันทึกการแก้ไขเรียบร้อย", () => setEditing(null));
              }}
              className="space-y-3"
            >
              <input type="hidden" name="id" value={editing.id} />
              <div>
                <label className="mb-1 block text-xs font-bold">ชื่อกิจกรรม</label>
                <input name="title" defaultValue={editing.title} required className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">ประเภท</label>
                  <select name="type" defaultValue={editing.type} className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
                    <option value="training">ฝึกซ้อม</option>
                    <option value="match">แข่งขัน</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">รุ่นอายุ</label>
                  <select name="ageGroup" defaultValue={editing.age_group ?? ""} className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm">
                    <option value="">ทุกรุ่นอายุ</option>
                    {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">วันที่</label>
                  <input name="date" type="date" defaultValue={toBangkokDate(editing.start_at)} required className="min-h-10 w-full rounded-xl border border-slate-200 px-2 text-xs" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">เวลาเริ่ม</label>
                  <input name="startTime" type="time" defaultValue={toBangkokTime(editing.start_at)} required className="min-h-10 w-full rounded-xl border border-slate-200 px-2 text-xs" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">ชั่วโมง</label>
                  <input name="durationHours" type="number" step="0.5" defaultValue={calcDurationHours(editing.start_at, editing.end_at)} className="min-h-10 w-full rounded-xl border border-slate-200 px-2 text-xs" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">สถานที่</label>
                <input name="location" defaultValue={editing.location} className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">รายละเอียด</label>
                <textarea name="description" rows={2} defaultValue={editing.description ?? ""} className="w-full rounded-xl border border-slate-200 p-2 text-sm" />
              </div>
              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <div className="flex gap-1.5">
                  <Link href={`/admin/events/${editing.id}`} className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                    เช็กชื่อ & อนุมัติงบ →
                  </Link>
                  <button
                    type="button"
                    onClick={() => { setCloning(editing); setEditing(null); }}
                    className="rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700"
                  >
                    โคลนงานนี้
                  </button>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold">ปิด</button>
                  <button disabled={pending} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">บันทึกการแก้ไข</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clone Modal */}
      {cloning && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="mb-3 text-lg font-bold">โคลนกิจกรรมไปยังวันใหม่</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(cloneEvent, fd, "โคลนกิจกรรมเรียบร้อย!", () => setCloning(null));
              }}
              className="space-y-3"
            >
              <input type="hidden" name="sourceId" value={cloning.id} />
              <div>
                <label className="mb-1 block text-xs font-bold">ชื่อกิจกรรมใหม่</label>
                <input name="title" defaultValue={cloning.title.replace(/^\[ยกเลิกฟรี\]\s*/, "")} required className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">วันที่ต้องการโคลนไป</label>
                <input name="targetDate" type="date" defaultValue={todayKey} required className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCloning(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold">ยกเลิก</button>
                <button disabled={pending} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">ยืนยันโคลนกิจกรรม</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
