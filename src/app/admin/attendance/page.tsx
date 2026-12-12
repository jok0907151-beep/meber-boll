import { redirect } from "next/navigation";
import { createClient, getCachedProfile } from "@/lib/supabase/server";
import { AttendanceCalendar, type AttendanceEntry } from "./attendance-calendar";

export const instant = false;

function toBangkokDateKey(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

export default async function AdminAttendancePage() {
  const me = await getCachedProfile();
  if (!me || !["owner", "finance", "coach"].includes(me.role)) {
    redirect("/member");
  }

  const now = new Date();
  const todayKey = now.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const start = new Date(now.getTime() - 369 * 86400000);

  const days = Array.from({ length: 370 }, (_, idx) => {
    const d = new Date(now.getTime() - (369 - idx) * 86400000);
    return {
      dateKey: d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }),
      label: d.toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" }),
      weekday: d.toLocaleDateString("th-TH", { weekday: "short", timeZone: "Asia/Bangkok" }),
    };
  });

  const sb = await createClient();
  const { data } = await sb
    .from("attendance")
    .select("id, status, checked_at, events(title), profiles:member_id(full_name, nickname, member_code, is_goalkeeper)")
    .gte("checked_at", start.toISOString())
    .order("checked_at", { ascending: false });

  type RawAtt = {
    id: number;
    status: string;
    checked_at: string;
    events: { title?: string } | null;
    profiles: { full_name?: string; nickname?: string | null; member_code?: string | null; is_goalkeeper?: boolean } | null;
  };

  const entries: AttendanceEntry[] = ((data ?? []) as unknown as RawAtt[]).map((r) => ({
    id: r.id,
    dateKey: toBangkokDateKey(r.checked_at),
    timeText: new Date(r.checked_at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }),
    memberName: r.profiles?.full_name ?? "ไม่ระบุชื่อ",
    nickname: r.profiles?.nickname ?? null,
    memberCode: r.profiles?.member_code ?? null,
    isGoalkeeper: !!r.profiles?.is_goalkeeper,
    eventTitle: r.events?.title ?? "ฝึกซ้อม",
    status: r.status,
  }));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
      <h1 className="mb-4 text-2xl font-bold">สรุปมาสนามรายวัน & ปฏิทินย้อนหลัง 30–370 วัน</h1>
      <AttendanceCalendar days={days} entries={entries} todayKey={todayKey} />
    </main>
  );
}
