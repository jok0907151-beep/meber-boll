import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { MediaUploadForm } from "./media-upload-form";
import { deleteMedia, freeWebStorage, syncMediaToGdrive } from "./actions";

export const instant = false;

function fmtMB(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default async function AdminMediaPage() {
  const { sb } = await requireRole(["owner", "coach"]);

  const [{ data: mediaList }, { data: events }, { data: ageRow }, { data: gdRows }] = await Promise.all([
    sb
      .from("activity_media")
      .select("id, title, media_type, storage_path, gdrive_url, file_size_bytes, age_group, created_at, events(title)")
      .order("id", { ascending: false })
      .limit(100),
    sb.from("events").select("id, title").order("start_at", { ascending: false }).limit(30),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
    sb.from("settings").select("key, value").in("key", ["gdrive_sync_enabled", "gdrive_webhook_url"]),
  ]);

  const ageGroups: string[] = Array.isArray(ageRow?.value) ? ageRow.value : ["U8", "U10", "U12", "U14", "U16", "U18", "Open"];
  const gdMap = new Map((gdRows ?? []).map((r) => [r.key, r.value]));
  const gdriveReady =
    (gdMap.get("gdrive_sync_enabled") === true || gdMap.get("gdrive_sync_enabled") === "true") &&
    Boolean(String(gdMap.get("gdrive_webhook_url") ?? "").replace(/^"|"$/g, "").trim());

  const items = mediaList ?? [];
  const totalBytes = items.reduce((s, m) => s + Number(m.file_size_bytes || 0), 0);
  const photoBytes = items.filter((m) => m.media_type === "photo").reduce((s, m) => s + Number(m.file_size_bytes || 0), 0);
  const videoBytes = items.filter((m) => m.media_type === "video").reduce((s, m) => s + Number(m.file_size_bytes || 0), 0);
  const gdriveCount = items.filter((m) => Boolean(m.gdrive_url)).length;
  const freeQuotaBytes = 1024 * 1024 * 1024; // Supabase Free 1 GB
  const pct = Math.min(100, Math.round((totalBytes / freeQuotaBytes) * 100));

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">คลังรูป & วิดีโอกิจกรรม + ความจุ</h1>
          <p className="text-sm text-muted">เก็บรูป/คลิปซ้อม ส่งขึ้น Google Drive ฟรี (ค่อยเสียบทีหลังได้) และติดตามพื้นที่จัดเก็บ</p>
        </div>
        <Link
          href="/admin/settings"
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            gdriveReady ? "bg-accent-green text-primary-dark" : "bg-amber-100 text-amber-800"
          }`}
        >
          {gdriveReady ? "Google Drive เชื่อมต่อแล้ว ✅" : "ยังไม่เสียบ Google Drive → ตั้งค่าทีหลัง"}
        </Link>
      </div>

      {/* แผงแสดงความจุพื้นที่จัดเก็บ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-muted">ความจุบนเว็บที่ใช้ไป (โควตาฟรี 1 GB)</span>
            <span className="text-secondary">{fmtMB(totalBytes)} / 1,024 MB ({pct}%)</span>
          </div>
          <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(2, pct)}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">
            รูปภาพ: {fmtMB(photoBytes)} · วิดีโอ: {fmtMB(videoBytes)} · เก็บบน Google Drive (ฟรี 15 GB): {gdriveCount} รายการ
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">จำนวนรูปภาพ</p>
          <p className="mt-1 text-2xl font-bold text-primary-dark">{items.filter((m) => m.media_type === "photo").length}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">จำนวนวิดีโอ</p>
          <p className="mt-1 text-2xl font-bold text-secondary">{items.filter((m) => m.media_type === "video").length}</p>
        </div>
      </div>

      <MediaUploadForm events={events ?? []} ageGroups={ageGroups} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.length === 0 && (
          <p className="col-span-full rounded-2xl bg-white p-8 text-center text-sm text-muted shadow-sm">
            ยังไม่มีรูปหรือวิดีโอกิจกรรม
          </p>
        )}
        {items.map((m) => {
          const publicUrl = m.storage_path
            ? sb.storage.from("activity-media").getPublicUrl(m.storage_path).data.publicUrl
            : null;
          const evTitle = (m.events as { title?: string } | null)?.title;
          return (
            <div key={m.id} className="flex flex-col justify-between overflow-hidden rounded-2xl bg-white shadow-sm">
              <div>
                {publicUrl && m.media_type === "photo" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={publicUrl} alt={m.title} className="h-44 w-full object-cover" />
                ) : publicUrl && m.media_type === "video" ? (
                  <video src={publicUrl} controls className="h-44 w-full bg-black object-cover" />
                ) : (
                  <div className="grid h-44 place-items-center bg-accent-blue/30 text-sm font-bold text-secondary">
                    {m.media_type === "video" ? "🎬 วิดีโอบน Google Drive" : "📷 รูปภาพบน Google Drive"}
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold">
                      {m.media_type === "photo" ? "รูปภาพ" : "วิดีโอ"}
                    </span>
                    {m.age_group && (
                      <span className="rounded-full bg-accent-blue px-2 py-0.5 font-bold text-secondary">{m.age_group}</span>
                    )}
                    {m.file_size_bytes > 0 && <span className="ml-auto text-muted">{fmtMB(m.file_size_bytes)}</span>}
                  </div>
                  <h3 className="mt-2 font-bold text-ink">{m.title}</h3>
                  {evTitle && <p className="text-xs text-muted">กิจกรรม: {evTitle}</p>}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 border-t border-slate-100 p-3">
                {m.gdrive_url && (
                  <a
                    href={m.gdrive_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-accent-green px-2.5 py-1 text-xs font-bold text-primary-dark"
                  >
                    เปิด Google Drive ↗
                  </a>
                )}
                {!m.gdrive_url && m.storage_path && gdriveReady && (
                  <form action={syncMediaToGdrive}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="rounded-lg bg-accent-blue px-2.5 py-1 text-xs font-bold text-secondary">
                      ส่งขึ้น Drive
                    </button>
                  </form>
                )}
                {m.gdrive_url && m.storage_path && (
                  <form action={freeWebStorage}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                      คืนพื้นที่เว็บ
                    </button>
                  </form>
                )}
                <form action={deleteMedia} className="ml-auto">
                  <input type="hidden" name="id" value={m.id} />
                  <button className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-danger">ลบ</button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
