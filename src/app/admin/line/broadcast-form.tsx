"use client";
import { useState, useTransition } from "react";
import { Send } from "lucide-react";

type GroupCount = { group: string; label: string; count: number };

export function BroadcastForm({ groups }: { groups: GroupCount[] }) {
  const [ageGroup, setAgeGroup] = useState("all");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  const selectedCount = groups.find((g) => g.group === ageGroup)?.count ?? 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    start(async () => {
      const res = await fetch("/api/admin/line/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ageGroup, title, body }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(j.error || "ส่งไม่สำเร็จ");
        return;
      }
      setMsg(`ส่งข้อความไปยัง ${j.count ?? 0} คนเรียบร้อย ✅`);
      setTitle("");
      setBody("");
    });
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-bold">ส่งประกาศ / แจ้งเตือนทาง LINE</h2>
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">กลุ่มเป้าหมาย</label>
          <select
            value={ageGroup}
            onChange={(e) => setAgeGroup(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          >
            {groups.map((g) => (
              <option key={g.group} value={g.group}>
                {g.label} (ผูก LINE แล้ว {g.count} คน)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">หัวข้อ</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="เช่น แจ้งเลื่อนเวลาซ้อมวันเสาร์"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">ข้อความ</label>
          <textarea
            required
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="รายละเอียดประกาศ..."
            className="w-full rounded-xl border border-slate-200 p-3 text-sm"
          />
        </div>
        {msg && <p className="text-sm font-bold text-primary-dark">{msg}</p>}
        <button
          disabled={pending}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {pending ? "กำลังส่ง..." : `ส่งประกาศถึง ${selectedCount} คน`}
        </button>
      </div>
    </form>
  );
}
