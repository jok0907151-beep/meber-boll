import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { EventsManager, type EventItem, type EventLogItem } from "./events-manager";

export const instant = false;

export default async function AdminEventsPage() {
  const { sb } = await requireRole(["owner", "finance", "coach"]);
  const [{ data: eventsRaw }, { data: ageRow }, { data: logsRaw }] = await Promise.all([
    sb
      .from("events")
      .select("id, type, title, description, start_at, end_at, location, age_group, created_at, billing_mode, member_fee, club_subsidy_per_person, club_budget_total, required_approvals, reg_open_at, reg_close_at, is_cancelled, sponsors, attendance(count)")
      .order("start_at", { ascending: false })
      .limit(90),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
    sb
      .from("audit_logs")
      .select("id, action, entity_id, before, after, at, profiles:actor_id(full_name)")
      .eq("entity", "event")
      .order("at", { ascending: false })
      .limit(25),
  ]);

  const ageGroups: string[] = Array.isArray(ageRow?.value)
    ? ageRow.value
    : ["ต่ำกว่า 20", "ต่ำกว่า 30", "35", "40", "45", "50", "55", "60", "65", "มากกว่า 65"];

  const events: EventItem[] = (eventsRaw ?? []).map((ev) => ({
    id: ev.id,
    type: ev.type === "match" || ev.type === "activity" ? ev.type : "training",
    title: ev.title,
    description: ev.description ?? null,
    start_at: ev.start_at,
    end_at: ev.end_at ?? null,
    location: ev.location,
    age_group: ev.age_group ?? null,
    created_at: ev.created_at ?? ev.start_at,
    billing_mode: (ev.billing_mode as EventItem["billing_mode"]) ?? "daily_or_monthly",
    member_fee: Number(ev.member_fee ?? 0),
    club_subsidy_per_person: Number(ev.club_subsidy_per_person ?? 0),
    club_budget_total: Number(ev.club_budget_total ?? 0),
    required_approvals: Number(ev.required_approvals ?? 0),
    reg_open_at: ev.reg_open_at ?? null,
    reg_close_at: ev.reg_close_at ?? null,
    is_cancelled: !!ev.is_cancelled,
    sponsors: Array.isArray(ev.sponsors) ? (ev.sponsors as string[]) : [],
    attendanceCount: (ev.attendance as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));

  type RawLog = {
    id: number;
    action: string;
    entity_id: string | null;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    at: string;
    profiles: { full_name?: string } | null;
  };

  const logs: EventLogItem[] = ((logsRaw ?? []) as unknown as RawLog[]).map((l) => ({
    id: l.id,
    action: l.action,
    entity_id: l.entity_id,
    before: l.before,
    after: l.after,
    at: l.at,
    actorName: l.profiles?.full_name ?? "แอดมิน",
  }));

  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">ตารางปฏิทิน & เปิดกิจกรรมชมรม</h1>
          <p className="text-sm text-muted">สร้างรายวัน โคลน แก้ไข เปลี่ยนชื่อ ยกเลิกฟรี และดูประวัติทั้งหมดในหน้าเดียว</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/attendance" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
            สถิติมาสนาม 30–370 วัน →
          </Link>
          <Link href="/coach/scan" className="rounded-xl bg-secondary px-4 py-2 text-sm font-bold text-white">
            เปิดหน้าสแกนเช็กชื่อ →
          </Link>
        </div>
      </div>

      <EventsManager events={events} logs={logs} ageGroups={ageGroups} todayKey={todayKey} />
    </main>
  );
}
