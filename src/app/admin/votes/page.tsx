"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function AdminVotesPage() {
  const [type, setType] = useState<"president" | "meeting_call">("president");
  const [title, setTitle] = useState("");
  const [optionsText, setOptionsText] = useState("ผู้สมัครคนที่ 1, ผู้สมัครคนที่ 2");
  const [msg, setMsg] = useState("");

  async function createVote(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    const options = type === "meeting_call" ? ["เห็นด้วย", "ไม่เห็นด้วย"] : optionsText.split(",").map((s) => s.trim()).filter(Boolean);
    const { error } = await sb.from("club_votes").insert({
      type,
      title: title.trim(),
      options,
      threshold_pct: 60,
      created_by: user?.id ?? null,
    });
    if (error) return setMsg(error.message);
    setTitle("");
    setMsg("เปิดรอบโหวตเรียบร้อยแล้ว (สมาชิกโหวตได้ที่ /member/votes)");
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-bold">จัดการรอบโหวตชมรม</h1>
      <form onSubmit={createVote} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <select value={type} onChange={(e) => setType(e.target.value as "president" | "meeting_call")} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
          <option value="president">โหวตเลือกประธานชมรม</option>
          <option value="meeting_call">โหวตไม่เห็นด้วย / เรียกประชุม (&gt;60%)</option>
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="หัวข้อการโหวต" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
        {type === "president" && (
          <input value={optionsText} onChange={(e) => setOptionsText(e.target.value)} placeholder="รายชื่อผู้สมัคร (คั่นด้วยเครื่องหมาย ,)" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        )}
        <button className="w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-white">เปิดรอบโหวต</button>
        {msg && <p className="text-xs font-bold text-emerald-600">{msg}</p>}
      </form>
    </div>
  );
}
