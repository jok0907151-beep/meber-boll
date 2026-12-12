import { createClient } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";

export const instant = false;

export default async function AnnouncementsPage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const activeId = await getActiveMemberId(user!.id);

  const [{ data: profile }, { data: list }] = await Promise.all([
    sb.from("profiles").select("age_group").eq("id", activeId).single(),
    sb
      .from("announcements")
      .select("id, title, body, target_group, pinned, published_at")
      .order("pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(30),
  ]);

  const myAge = profile?.age_group;
  const visible = (list ?? []).filter(
    (a) => a.target_group === "all" || (myAge && a.target_group === myAge)
  );

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6">
      <h1 className="mb-5 text-2xl font-bold text-ink">ประกาศจากชมรม</h1>
      <div className="space-y-3">
        {visible.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-muted shadow-sm">
            ยังไม่มีประกาศในขณะนี้
          </p>
        )}
        {visible.map((a) => (
          <article key={a.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              {a.pinned && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  📌 ปักหมุด
                </span>
              )}
              <span className="rounded-full bg-accent-blue px-2.5 py-0.5 text-xs font-bold text-secondary">
                {a.target_group === "all" ? "ทุกคน" : a.target_group}
              </span>
              <span className="ml-auto text-xs text-muted">
                {new Date(a.published_at).toLocaleDateString("th-TH")}
              </span>
            </div>
            <h2 className="mt-2 font-bold text-ink">{a.title}</h2>
            <p className="mt-1 whitespace-pre-line text-sm text-muted">{a.body}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
