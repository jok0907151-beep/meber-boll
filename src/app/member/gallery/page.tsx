import { createClient } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";

export const instant = false;

export default async function MemberGalleryPage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const activeId = await getActiveMemberId(user!.id);

  const [{ data: profile }, { data: list }] = await Promise.all([
    sb.from("profiles").select("age_group").eq("id", activeId).single(),
    sb
      .from("activity_media")
      .select("id, title, media_type, storage_path, gdrive_url, age_group, created_at, events(title)")
      .order("id", { ascending: false })
      .limit(60),
  ]);

  const myAge = profile?.age_group;
  const visible = (list ?? []).filter((m) => !m.age_group || m.age_group === myAge);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-1 text-2xl font-bold text-ink">รูป & วิดีโอกิจกรรม</h1>
      <p className="mb-5 text-sm text-muted">ภาพบรรยากาศการซ้อมและแข่งขันของชมรม</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {visible.length === 0 && (
          <p className="col-span-full rounded-2xl bg-white p-8 text-center text-sm text-muted shadow-sm">
            ยังไม่มีรูปหรือวิดีโอกิจกรรม
          </p>
        )}
        {visible.map((m) => {
          const publicUrl = m.storage_path
            ? sb.storage.from("activity-media").getPublicUrl(m.storage_path).data.publicUrl
            : null;
          return (
            <div key={m.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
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
                <p className="font-bold text-ink">{m.title}</p>
                <div className="mt-2 flex items-center justify-between text-xs text-muted">
                  <span>{new Date(m.created_at).toLocaleDateString("th-TH")}</span>
                  {m.gdrive_url && (
                    <a
                      href={m.gdrive_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-secondary hover:underline"
                    >
                      เปิดใน Google Drive ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
