import Link from "next/link";
import { CalendarCheck2, Vote as VoteIcon } from "lucide-react";
import { createClient, getCachedUser } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";
import { FingerprintCheckinButton } from "@/components/member/fingerprint-checkin-button";
import { ConfirmAttendanceCard } from "@/components/member/confirm-attendance-card";
import { signMemberQr } from "@/lib/qr-token";
import { MemberQR } from "./member-qr";

export const instant = false;

function calcDaysLeft(endDate: string) {
  return Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
}

export default async function MemberHome() {
  const user = await getCachedUser();
  const sb = await createClient();
  const activeId = await getActiveMemberId(user!.id);
  const [{ data: profile }, { data: ms }, { data: bills }, { data: dynFlag }, { data: pendingAtt }] = await Promise.all([
    sb.from("profiles").select("member_code, full_name, age_group, line_user_id, is_active").eq("id", activeId).single(),
    sb.from("memberships").select("end_date, status, packages(name)").eq("member_id", activeId).eq("status", "active").order("end_date", { ascending: false }).limit(1).maybeSingle(),
    sb.from("invoices").select("id, unique_amount, due_date, status").eq("member_id", activeId).in("status", ["unpaid", "overdue"]),
    sb.from("settings").select("value").eq("key", "dynamic_qr_enabled").maybeSingle(),
    sb.from("attendance").select("id, checked_at, events(title)").eq("member_id", activeId).eq("status", "pending_confirm").order("checked_at", { ascending: false }),
  ]);
  const isDynamicQr = dynFlag?.value !== false && dynFlag?.value !== "false";
  const qrPayload = isDynamicQr ? signMemberQr(activeId) : activeId;
  const pendingItems = (pendingAtt ?? []).map((a) => ({
    id: a.id,
    eventTitle: (a.events as { title?: string } | null)?.title ?? "ฝึกซ้อม",
    checkedAt: a.checked_at,
  }));
  const end = ms?.end_date ? new Date(ms.end_date) : null;
  const daysLeft = ms?.end_date ? calcDaysLeft(ms.end_date) : null;
  const active = profile?.is_active !== false && daysLeft !== null && daysLeft >= 0;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <p className="text-muted">สวัสดี 👋</p>
      <h1 className="mb-5 text-2xl font-bold">{profile?.full_name || "สมาชิก"}</h1>

      <section className="rounded-3xl bg-primary p-5 text-white shadow-lg">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm opacity-80">บัตรสมาชิก {profile?.member_code ? `· ${profile.member_code}` : ""}</p>
            <p className="text-lg font-bold">คลองเรียน เอฟซี</p>
            <p className="mt-1 text-sm opacity-90">{(ms?.packages as { name?: string } | null)?.name ?? "ยังไม่มีแพ็กเกจ"} {profile?.age_group ? `· ${profile.age_group}` : ""}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${active ? "bg-white text-primary" : "bg-danger text-white"}`}>
            {active ? "ใช้งานอยู่" : "หมดอายุ"}
          </span>
        </div>
        <div className="mt-4 flex items-end justify-between">
          <div className="text-sm">
            <p className="opacity-80">หมดอายุ</p>
            <p className="font-bold">{end ? end.toLocaleDateString("th-TH", { dateStyle: "medium" }) : "-"}</p>
            {active && <p className="opacity-90">เหลือ {daysLeft} วัน</p>}
          </div>
          <div className="rounded-xl bg-white p-2"><MemberQR value={qrPayload} dynamic={isDynamicQr} /></div>
        </div>
      </section>

      <ConfirmAttendanceCard items={pendingItems} />

      <FingerprintCheckinButton />

      <Link
        href="/member/link-line"
        className={`mt-4 flex items-center justify-between rounded-2xl p-4 text-sm font-bold ${
          profile?.line_user_id ? "bg-white text-primary-dark shadow-sm" : "bg-accent-blue text-secondary"
        }`}
      >
        <span>{profile?.line_user_id ? "เชื่อมต่อ LINE รับแจ้งเตือนแล้ว ✅" : "💬 เชื่อมต่อ LINE เพื่อรับแจ้งเตือน"}</span>
        <span>→</span>
      </Link>

      <h2 className="mb-2 mt-6 font-bold">บิลค้างชำระ</h2>
      {bills?.length ? bills.map((b) => (
        <Link key={b.id} href={`/member/pay/${b.id}`} className="mb-2 flex items-center justify-between rounded-2xl border border-amber-200 bg-white p-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-bold">฿{Number(b.unique_amount).toFixed(2)}</p>
              {b.status === "overdue" && (
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-danger">เลยกำหนดชำระ</span>
              )}
            </div>
            <p className="text-sm text-muted">ครบกำหนด {b.due_date ?? "-"}</p>
          </div>
          <span className="rounded-xl bg-primary px-4 py-2 font-bold text-white">จ่ายเลย</span>
        </Link>
      )) : <p className="rounded-2xl bg-accent-green p-4 text-primary-dark">ไม่มีบิลค้าง 🎉</p>}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Link href="/member/activities" className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-4 text-center shadow-sm transition hover:bg-emerald-50/40">
          <CalendarCheck2 className="h-5 w-5 text-primary" />
          <p className="text-sm font-bold text-ink">กิจกรรมชมรม</p>
          <p className="text-xs text-muted">ยอมรับ / ปฏิเสธ / เสื้อ</p>
        </Link>
        <Link href="/member/votes" className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-4 text-center shadow-sm transition hover:bg-blue-50/40">
          <VoteIcon className="h-5 w-5 text-secondary" />
          <p className="text-sm font-bold text-ink">โหวตชมรม</p>
          <p className="text-xs text-muted">ประธาน / ประชุม</p>
        </Link>
      </div>
    </main>
  );
}
