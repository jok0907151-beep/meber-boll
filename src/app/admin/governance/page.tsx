"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Approval = { id: string; ref_type: string; ref_id: string; approver_id: string; decision: string; comment: string | null };
type TeamSplit = { id: string; event_id: string; mode: "50_50" | "90_10"; objective: string | null; created_at: string };

export default function AdminGovernancePage() {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [splits, setSplits] = useState<TeamSplit[]>([]);
  const [refType, setRefType] = useState<"event_invite" | "meeting" | "donation">("event_invite");
  const [title, setTitle] = useState("");
  const [splitMode, setSplitMode] = useState<"50_50" | "90_10">("50_50");
  const [splitNote, setSplitNote] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const sb = createClient();
    const [{ data: a }, { data: s }] = await Promise.all([
      sb.from("finance_approvals").select("*").order("created_at", { ascending: false }).limit(30),
      sb.from("team_splits").select("*").order("created_at", { ascending: false }).limit(20),
    ]);
    setApprovals((a as Approval[]) ?? []);
    setSplits((s as TeamSplit[]) ?? []);
  }

  useEffect(() => { load(); }, []);

  async function submitApproval(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return;
    const { error } = await sb.from("finance_approvals").insert({
      ref_type: refType,
      ref_id: crypto.randomUUID(),
      approver_id: user.id,
      decision: "approved",
      comment: title.trim() || null,
    });
    if (error) return setMsg(error.message);
    setTitle("");
    setMsg("บันทึกการอนุมัติเรียบร้อยแล้ว");
    load();
  }

  async function submitSplit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    const { error } = await sb.from("team_splits").insert({
      event_id: crypto.randomUUID(),
      mode: splitMode,
      objective: splitNote.trim() || (splitMode === "50_50" ? "เพื่อชัยชนะ (คนใน 50% / คนนอก 50%)" : "เพื่อเข้าร่วมระบบ (คนใน 90% / คนนอก 10%)"),
      created_by: user?.id ?? null,
    });
    if (error) return setMsg(error.message);
    setSplitNote("");
    setMsg("บันทึกโปรแกรมส่งทีมเรียบร้อยแล้ว");
    load();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">กฎชมรม, อนุมัติ 3–5 คน & โปรแกรมโค้ชส่งทีม</h1>

      <section className="grid grid-cols-1 gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2">
        <div>
          <h2 className="font-bold text-primary">กติกาการเงิน & ค่าบำรุงชมรม</h2>
          <ul className="mt-2 space-y-1 text-xs text-slate-700">
            <li>• ค่าเตะบอลรายวัน: มาวันไหนจ่ายวันนั้น (คนไม่ครบ เจ้าของยกเลิกฟรีได้)</li>
            <li>• ค่าเตะบอลรายเดือน (เหมา): เก็บทุกวันที่ <strong>28–3</strong> ของเดือน</li>
            <li>• <strong>ผู้รักษาประตู (ประตู):</strong> เล่นฟรี</li>
            <li>• <strong>ค่าสมาชิกชมรม:</strong> 50 บาท/เดือน (ทุกคน)</li>
            <li>• <strong>สปอนเซอร์:</strong> โฆษณา/ประกาศเกียรติคุณ 1,000 บาท/วัน</li>
          </ul>
        </div>
        <div>
          <h2 className="font-bold text-secondary">กิจกรรมบังคับประจำปี & กฎสนาม</h2>
          <ul className="mt-2 space-y-1 text-xs text-slate-700">
            <li>• ฟุตบอลอาวุโส 1 ครั้ง/ปี & ฟุตบอลโอเพน 1 ครั้ง/ปี</li>
            <li>• ทำเสื้อชมรมปีละ 2 ตัว (2 สี: เหย้า / เยือน)</li>
            <li>• ออกงาน/เชิญชวน: แนบเอกสารเรียนเชิญ + <strong>อนุมัติ 3 คนขึ้นไป</strong></li>
            <li>• เข้าร่วมประชุม: <strong>อนุมัติ 5 คนขึ้นไป</strong> (เรียกประชุมโหวต &gt;60%)</li>
            <li>• กฎเตะบอล: แพ้อยู่ / ชนะออก (ตามชั่วโมงที่กำหนด)</li>
          </ul>
        </div>
      </section>

      {msg && <p className="rounded-xl bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">{msg}</p>}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">บันทึกอนุมัติ (เกณฑ์ 3–5 คน)</h2>
          <form onSubmit={submitApproval} className="space-y-2">
            <select value={refType} onChange={(e) => setRefType(e.target.value as "event_invite" | "meeting" | "donation")} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="event_invite">ออกงาน/เชิญชวน (ต้องอนุมัติ 3+ คน)</option>
              <option value="meeting">เข้าร่วมประชุม (ต้องอนุมัติ 5+ คน)</option>
              <option value="donation">ทำบุญ / บริจาค</option>
            </select>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="รายละเอียด / เลขที่เอกสารเรียนเชิญ" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
            <button className="w-full rounded-xl bg-primary py-2 text-sm font-bold text-white">กดอนุมัติรายการ</button>
          </form>
          <div className="space-y-1.5 pt-2">
            {approvals.map((a) => (
              <div key={a.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                <span className="font-bold">{a.ref_type === "meeting" ? "ประชุม (5+)" : a.ref_type === "event_invite" ? "ออกงาน (3+)" : "ทำบุญ/บริจาค"}</span> · {a.comment || "-"}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">โค้ชออกโปรแกรมส่งทีม (50/50 vs 90/10)</h2>
          <form onSubmit={submitSplit} className="space-y-2">
            <select value={splitMode} onChange={(e) => setSplitMode(e.target.value as "50_50" | "90_10")} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="50_50">เพื่อชัยชนะ: คนใน 50% / คนนอก 50%</option>
              <option value="90_10">เพื่อเข้าร่วมระบบ: คนใน 90% / คนนอก 10%</option>
            </select>
            <input value={splitNote} onChange={(e) => setSplitNote(e.target.value)} placeholder="ชื่อรายการแข่ง / โปรแกรมฝึกซ้อม" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <button className="w-full rounded-xl bg-secondary py-2 text-sm font-bold text-white">บันทึกโปรแกรมส่งทีม</button>
          </form>
          <div className="space-y-1.5 pt-2">
            {splits.map((s) => (
              <div key={s.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                <span className="font-bold">{s.mode === "50_50" ? "50/50 เพื่อชัยชนะ" : "90/10 เข้าร่วมระบบ"}</span> · {s.objective}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
