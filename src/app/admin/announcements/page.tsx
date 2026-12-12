import { requireRole } from "@/lib/auth/roles";
import { createAnnouncement, deleteAnnouncement } from "./actions";

export const instant = false;

export default async function AdminAnnouncementsPage() {
  const { sb } = await requireRole(["owner", "coach"]);
  const [{ data: list }, { data: ageRow }] = await Promise.all([
    sb.from("announcements").select("id, title, body, target_group, pinned, published_at").order("pinned", { ascending: false }).order("published_at", { ascending: false }).limit(30),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
  ]);
  const ageGroups: string[] = Array.isArray(ageRow?.value) ? ageRow.value : ["U8", "U10", "U12", "U14", "U16", "U18", "Open"];

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <h1 className="mb-5 text-2xl font-bold">ประกาศชมรม</h1>

      <form action={createAnnouncement} className="mb-6 space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input name="title" required placeholder="หัวข้อประกาศ" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-2" />
          <select name="targetGroup" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm">
            <option value="all">ทุกคน</option>
            {ageGroups.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <textarea name="body" required rows={3} placeholder="รายละเอียดประกาศ..." className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="pinned" className="h-4 w-4 accent-primary" />
            <span>ปักหมุดไว้บนสุด</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="sendPush" className="h-4 w-4 accent-primary" />
            <span>ส่ง Web Push แจ้งเตือนทันที</span>
          </label>
        </div>
        <button className="min-h-11 rounded-xl bg-primary px-6 text-sm font-bold text-white">+ โพสต์ประกาศ</button>
      </form>

      <div className="space-y-3">
        {list?.map((a) => (
          <div key={a.id} className="flex items-start justify-between gap-4 rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                {a.pinned && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">ปักหมุด</span>}
                <span className="rounded-full bg-accent-blue px-2 py-0.5 text-xs font-bold text-secondary">{a.target_group}</span>
                <span className="text-xs text-muted">{new Date(a.published_at).toLocaleDateString("th-TH")}</span>
              </div>
              <h2 className="mt-1 font-bold text-ink">{a.title}</h2>
              <p className="mt-1 text-sm text-muted">{a.body}</p>
            </div>
            <form action={deleteAnnouncement}>
              <input type="hidden" name="id" value={a.id} />
              <button className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-danger">ลบ</button>
            </form>
          </div>
        ))}
      </div>
    </main>
  );
}
