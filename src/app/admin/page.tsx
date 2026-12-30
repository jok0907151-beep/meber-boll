import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CalendarDays, CheckCircle2, QrCode, Tablet, UserPlus } from "lucide-react";
import { createClient, getCachedProfile } from "@/lib/supabase/server";
import { calculateMatchScore } from "@/lib/matching";
import { recordCash } from "./actions";
import { SlipQueue, type QueueRow } from "./slip-queue";

export const instant = false;

type RawRow = {
  id: number;
  amount: number;
  slip_url: string | null;
  slip_ref: string | null;
  created_at: string;
  invoices: {
    id: number;
    unique_amount: number;
    created_at: string;
    profiles: { full_name: string; bank_account_name: string | null } | null;
  } | null;
};

export default async function AdminPage() {
  const me = await getCachedProfile();
  if (!me || !["owner", "finance"].includes(me.role)) {
    redirect(me?.role === "coach" ? "/coach/scan" : "/member");
  }
  const sb = await createClient();

  const [
    { data: rows },
    { data: wallets },
    { data: ppRow },
    { count: activePkgCount },
    { count: activeEventCount },
    rsvpProbe,
    invProbe,
  ] = await Promise.all([
    sb
      .from("payments")
      .select(
        "id, amount, slip_url, slip_ref, created_at, invoices(id, unique_amount, created_at, profiles(full_name, bank_account_name))"
      )
      .eq("status", "pending")
      .order("created_at"),
    sb.from("wallets").select("id, name, balance").order("id"),
    sb.from("settings").select("value").eq("key", "promptpay_id").maybeSingle(),
    sb.from("packages").select("id", { count: "exact", head: true }).eq("active", true),
    sb.from("events").select("id", { count: "exact", head: true }).eq("is_cancelled", false),
    sb.from("event_rsvps").select("id", { count: "exact", head: true }),
    sb.from("club_inventory").select("id", { count: "exact", head: true }),
  ]);

  const promptpayVal = String(ppRow?.value ?? "0000000000").replace(/^"|"$/g, "");
  const promptpayReady = promptpayVal.length >= 10 && !/^0+$/.test(promptpayVal);
  const dbGrantsReady = !rsvpProbe.error && !invProbe.error;
  const hasEvents = (activeEventCount ?? 0) > 0;
  const allReady = promptpayReady && dbGrantsReady && hasEvents;

  const rawRows = (rows ?? []) as unknown as RawRow[];
  const slipPaths = rawRows.map((r) => r.slip_url).filter((p): p is string => !!p);
  const { data: signedList } = slipPaths.length > 0
    ? await sb.storage.from("slips").createSignedUrls(slipPaths, 600)
    : { data: [] };
  const signedMap = new Map((signedList ?? []).map((s) => [s.path, s.signedUrl]));

  const queue: QueueRow[] = rawRows.map((r) => ({
    id: r.id,
    amount: Number(r.amount),
    score: calculateMatchScore(r),
    url: r.slip_url ? (signedMap.get(r.slip_url) ?? null) : null,
    invoiceId: r.invoices?.id ?? null,
    memberName: r.invoices?.profiles?.full_name ?? "ไม่ระบุชื่อ",
    bankAccountName: r.invoices?.profiles?.bank_account_name ?? null,
  }));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">ตรวจสลิป & ภาพรวม</h1>
      </div>

      {/* Prominent Quick Action Bar */}
      <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Link href="/admin/events" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-slate-900 px-3 text-xs font-bold text-white shadow-sm hover:opacity-95">
          <CalendarDays className="h-4 w-4 text-emerald-400" />
          <span>เปิดกิจกรรม / ปฏิทิน</span>
        </Link>
        <Link href="/admin/members/new" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-3 text-xs font-bold text-white shadow-sm hover:bg-primary-dark">
          <UserPlus className="h-4 w-4" />
          <span>เปิดรับสมาชิกใหม่</span>
        </Link>
        <Link href="/coach/scan" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-secondary px-3 text-xs font-bold text-white shadow-sm hover:opacity-95">
          <QrCode className="h-4 w-4" />
          <span>สแกน QR เช็กชื่อ</span>
        </Link>
        <Link href="/kiosk" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white px-3 text-xs font-bold text-ink shadow-sm hover:bg-slate-50">
          <Tablet className="h-4 w-4 text-primary" />
          <span>เครื่องแอดมิน (Kiosk)</span>
        </Link>
      </div>

      {/* Live System Readiness Banner */}
      {allReady ? (
        <div className="mb-5 flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ระบบพร้อมใช้งานจริงครบทุกส่วน (ฐานข้อมูล · PromptPay · แพ็กเกจ {activePkgCount ?? 0} แบบ · กิจกรรม {activeEventCount ?? 0} รอบ)
          </span>
        </div>
      ) : (
        <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="mb-2.5 flex items-center gap-2 text-sm font-bold text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            เช็กความพร้อมก่อนเปิดใช้งานจริง
          </p>
          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div className={`flex items-center justify-between rounded-xl p-2.5 ${dbGrantsReady ? "bg-emerald-100/70 text-emerald-900" : "bg-red-100/80 text-red-900"}`}>
              <span className="font-bold">
                {dbGrantsReady ? "✓ ฐานข้อมูล 8 ตารางพร้อม" : "⚠ รอปลดล็อกสิทธิ์ SQL 0018"}
              </span>
            </div>
            <Link
              href="/admin/settings"
              className={`flex items-center justify-between rounded-xl p-2.5 font-bold transition hover:opacity-90 ${promptpayReady ? "bg-emerald-100/70 text-emerald-900" : "bg-white text-amber-900 ring-1 ring-amber-300"}`}
            >
              <span>{promptpayReady ? "✓ PromptPay ชมรมพร้อม" : "⚠ ยังไม่ได้ใส่เลข PromptPay จริง"}</span>
              {!promptpayReady && <span className="underline">ตั้งค่า →</span>}
            </Link>
            <Link
              href="/admin/events"
              className={`flex items-center justify-between rounded-xl p-2.5 font-bold transition hover:opacity-90 ${hasEvents ? "bg-emerald-100/70 text-emerald-900" : "bg-white text-amber-900 ring-1 ring-amber-300"}`}
            >
              <span>{hasEvents ? `✓ กิจกรรมเปิดอยู่ ${activeEventCount} รอบ` : "⚠ ยังไม่มีกิจกรรมในปฏิทิน"}</span>
              {!hasEvents && <span className="underline">เปิดเลย →</span>}
            </Link>
          </div>
        </section>
      )}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {wallets?.map((w) => (
          <div key={w.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm text-muted">{w.name}</p>
            <p className="text-xl font-bold text-secondary">
              ฿{Number(w.balance).toLocaleString("th-TH", { minimumFractionDigits: 2 })}
            </p>
          </div>
        ))}
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-muted">รอตรวจ</p>
          <p className="text-xl font-bold text-warning">{queue.length} รายการ</p>
        </div>
      </div>

      <form action={recordCash} className="mb-6 flex gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <input
          name="invoice"
          type="number"
          required
          placeholder="เลขบิล (รับเงินสด)"
          className="min-h-11 flex-1 rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-primary"
        />
        <button className="min-h-11 rounded-xl bg-secondary px-5 py-2 text-sm font-bold text-white hover:opacity-90">
          💵 รับเงินสด
        </button>
      </form>

      <SlipQueue rows={queue} />
    </main>
  );
}
