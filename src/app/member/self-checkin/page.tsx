import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";
import { FingerprintCheckinButton } from "@/components/member/fingerprint-checkin-button";
import { SelfCheckinButton } from "./self-checkin-button";

export const instant = false;

export default async function SelfCheckinPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const { event } = await searchParams;
  const eventId = Number(event || 0);
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const activeId = await getActiveMemberId(user!.id);

  const [{ data: flag }, { data: ev }, { data: profile }, { data: ms }] = await Promise.all([
    sb.from("settings").select("value").eq("key", "self_checkin_enabled").maybeSingle(),
    eventId ? sb.from("events").select("id, title, start_at, location").eq("id", eventId).maybeSingle() : Promise.resolve({ data: null }),
    sb.from("profiles").select("full_name, age_group").eq("id", activeId).single(),
    sb.from("memberships").select("end_date").eq("member_id", activeId).eq("status", "active").order("end_date", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const enabled = flag?.value !== false && flag?.value !== "false";
  const active = ms?.end_date ? new Date(ms.end_date) >= new Date() : false;

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6">
      <div className="rounded-3xl bg-white p-6 shadow-sm">
        <p className="text-xs font-bold text-primary">เช็กชื่อด้วยตัวเอง</p>
        <h1 className="mt-1 text-xl font-bold text-ink">{profile?.full_name || "สมาชิก"}</h1>
        <p className="text-xs text-muted">รุ่น {profile?.age_group || "-"} · สถานะ: {active ? "ใช้งานอยู่ ✅" : "หมดอายุ ⚠️"}</p>

        {!enabled ? (
          <p className="mt-4 rounded-xl bg-slate-100 p-4 text-sm text-muted">ระบบเช็กชื่อด้วยตัวเองถูกปิดอยู่ กรุณาให้โค้ชสแกนบัตร QR</p>
        ) : !ev ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">ไม่พบกิจกรรม กรุณาสแกน QR ประจำวันซ้อมใหม่อีกครั้ง</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-2xl bg-surface p-4">
              <p className="font-bold text-secondary">{ev.title}</p>
              <p className="text-xs text-muted">📍 {ev.location} · {new Date(ev.start_at).toLocaleString("th-TH")}</p>
            </div>
            <SelfCheckinButton eventId={ev.id} active={active} />
            <FingerprintCheckinButton eventId={ev.id} />
          </div>
        )}

        <Link href="/member" className="mt-5 block text-center text-sm font-bold text-secondary">
          ← กลับหน้าบัตรสมาชิก
        </Link>
      </div>
    </main>
  );
}
