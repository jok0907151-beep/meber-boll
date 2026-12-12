import { createClient } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";

export const instant = false;

function yesterdayIso() {
  return new Date(Date.now() - 86400000).toISOString();
}

export default async function SchedulePage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const activeId = await getActiveMemberId(user!.id);

  const [{ data: profile }, { data: events }, { data: attended }] = await Promise.all([
    sb.from("profiles").select("age_group").eq("id", activeId).single(),
    sb
      .from("events")
      .select("id, type, title, description, start_at, location, age_group")
      .gte("start_at", yesterdayIso())
      .order("start_at", { ascending: true })
      .limit(30),
    sb.from("attendance").select("event_id, status").eq("member_id", activeId),
  ]);

  const attMap = new Map((attended ?? []).map((a) => [a.event_id, a.status]));
  const myAge = profile?.age_group;
  const visible = (events ?? []).filter((e) => !e.age_group || e.age_group === myAge);

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6">
      <h1 className="mb-1 text-2xl font-bold text-ink">ตารางซ้อม & แข่งขัน</h1>
      <p className="mb-5 text-sm text-muted">
        {myAge ? `แสดงกิจกรรมรุ่น ${myAge} และกิจกรรมรวม` : "แสดงกิจกรรมทั้งหมด"}
      </p>

      <div className="space-y-3">
        {visible.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-muted shadow-sm">
            ยังไม่มีตารางซ้อมหรือแข่งขันเร็ว ๆ นี้
          </p>
        )}
        {visible.map((ev) => {
          const att = attMap.get(ev.id);
          return (
            <div key={ev.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    ev.type === "match" ? "bg-accent-blue text-secondary" : "bg-accent-green text-primary-dark"
                  }`}>
                    {ev.type === "match" ? "แข่งขัน" : "ฝึกซ้อม"}
                  </span>
                  {ev.age_group && (
                    <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-muted">
                      {ev.age_group}
                    </span>
                  )}
                </div>
                {att === "present" || att === "late" ? (
                  <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-white">
                    เช็กชื่อแล้ว ✓
                  </span>
                ) : att === "pending_confirm" ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    รอยืนยัน ⏳
                  </span>
                ) : att === "rejected" ? (
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-danger">
                    ปฏิเสธแล้ว
                  </span>
                ) : null}
              </div>
              <h2 className="mt-2 font-bold text-ink">{ev.title}</h2>
              <p className="mt-1 text-xs text-muted">
                📅 {new Date(ev.start_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}
              </p>
              <p className="text-xs text-muted">📍 {ev.location}</p>
              {ev.description && <p className="mt-2 text-sm text-ink">{ev.description}</p>}
            </div>
          );
        })}
      </div>
    </main>
  );
}
