"use client";
import { useEffect, useState, useTransition } from "react";
import { approve, reject } from "./actions";

export type QueueRow = {
  id: number;
  amount: number;
  score: number;
  url: string | null;
  invoiceId: number | null;
  memberName: string;
  bankAccountName: string | null;
};

export function SlipQueue({ rows }: { rows: QueueRow[] }) {
  const [selected, setSelected] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (rows.length === 0) return;

      const key = e.key.toLowerCase();
      if (key === "j") {
        setSelected((i) => Math.min(i + 1, rows.length - 1));
      } else if (key === "k") {
        setSelected((i) => Math.max(i - 1, 0));
      } else if (key === "a") {
        const current = rows[selected];
        if (current && !pending) start(() => approve(current.id));
      } else if (key === "r") {
        const current = rows[selected];
        if (current && !pending) {
          const reason = prompt("เหตุผลที่ปฏิเสธ");
          if (reason) start(() => reject(current.id, reason));
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rows, selected, pending]);

  return (
    <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 text-xs text-muted">
        <span>คิวสลิปรอตรวจ ({rows.length})</span>
        <span className="hidden sm:inline">คีย์ลัด: J/K เลื่อนรายการ · A ยืนยัน · R ปฏิเสธ</span>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs text-muted">
          <tr>
            <th className="p-3">สลิป</th>
            <th>สมาชิก</th>
            <th>บิล</th>
            <th>ยอด</th>
            <th>คะแนน</th>
            <th className="pr-3 text-right">ดำเนินการ</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-muted">
                ไม่มีสลิปรอตรวจ 🎉
              </td>
            </tr>
          )}
          {rows.map((r, idx) => (
            <tr
              key={r.id}
              onClick={() => setSelected(idx)}
              className={`border-t border-slate-100 transition ${
                idx === selected ? "bg-accent-green/30" : "hover:bg-slate-50/70"
              }`}
            >
              <td className="p-3">
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.url} alt="สลิป" className="h-16 w-12 rounded object-cover" />
                  </a>
                ) : (
                  "-"
                )}
              </td>
              <td>
                <p className="font-medium text-ink">{r.memberName}</p>
                {r.bankAccountName && <p className="text-xs text-muted">{r.bankAccountName}</p>}
              </td>
              <td>#{r.invoiceId ?? "-"}</td>
              <td className="font-bold">฿{Number(r.amount).toFixed(2)}</td>
              <td>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    r.score >= 80 ? "bg-accent-green text-primary-dark" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {r.score}%
                </span>
              </td>
              <td className="pr-3">
                <div className="flex justify-end gap-2">
                  <button
                    disabled={pending}
                    onClick={() => start(() => approve(r.id))}
                    className="min-h-9 rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-50"
                  >
                    ยืนยัน
                  </button>
                  <button
                    disabled={pending}
                    onClick={() => {
                      const reason = prompt("เหตุผลที่ปฏิเสธ");
                      if (reason) start(() => reject(r.id, reason));
                    }}
                    className="min-h-9 rounded-lg bg-red-50 px-3 py-1.5 text-sm font-bold text-danger hover:bg-red-100 disabled:opacity-50"
                  >
                    ปฏิเสธ
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
