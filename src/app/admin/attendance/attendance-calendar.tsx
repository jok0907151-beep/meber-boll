"use client";
import { useState } from "react";

export type AttendanceEntry = {
  id: number;
  dateKey: string;
  timeText: string;
  memberName: string;
  nickname: string | null;
  memberCode: string | null;
  isGoalkeeper: boolean;
  eventTitle: string;
  status: string;
};

export function AttendanceCalendar({
  days,
  entries,
  todayKey,
}: {
  days: { dateKey: string; label: string; weekday: string }[];
  entries: AttendanceEntry[];
  todayKey: string;
}) {
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [rangeDays, setRangeDays] = useState<30 | 370>(30);

  const visibleDays = rangeDays === 30 ? days.slice(-30) : days;

  const byDay = new Map<string, AttendanceEntry[]>();
  for (const e of entries) {
    const list = byDay.get(e.dateKey) ?? [];
    list.push(e);
    byDay.set(e.dateKey, list);
  }

  const todayCount = (byDay.get(todayKey) ?? []).length;
  const selectedList = byDay.get(selectedDay) ?? [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">มาสนามวันนี้</p>
          <p className="text-2xl font-bold text-primary">{todayCount} คน</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-muted">รวมเช็กชื่อ 370 วัน</p>
          <p className="text-2xl font-bold text-secondary">{entries.length} ครั้ง</p>
        </div>
        <div className="col-span-2 rounded-2xl bg-white p-4 shadow-sm sm:col-span-1">
          <p className="text-xs text-muted">วันที่เลือกดู</p>
          <p className="text-lg font-bold">{selectedDay} ({selectedList.length} คน)</p>
        </div>
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">ปฏิทินย้อนหลัง {rangeDays} วัน (คลิกวันที่เพื่อดูรายชื่อ)</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => e.target.value && setSelectedDay(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-1 text-xs"
            />
            <button
              type="button"
              onClick={() => setRangeDays(30)}
              className={`rounded-xl px-3 py-1 text-xs font-bold ${rangeDays === 30 ? "bg-primary text-white" : "bg-slate-100 text-slate-700"}`}
            >
              30 วัน
            </button>
            <button
              type="button"
              onClick={() => setRangeDays(370)}
              className={`rounded-xl px-3 py-1 text-xs font-bold ${rangeDays === 370 ? "bg-primary text-white" : "bg-slate-100 text-slate-700"}`}
            >
              370 วัน
            </button>
          </div>
        </div>
        <div className="grid max-h-96 grid-cols-5 gap-2 overflow-y-auto sm:grid-cols-6 md:grid-cols-10">
          {visibleDays.map((d) => {
            const count = (byDay.get(d.dateKey) ?? []).length;
            const active = selectedDay === d.dateKey;
            return (
              <button
                key={d.dateKey}
                type="button"
                onClick={() => setSelectedDay(d.dateKey)}
                className={`flex flex-col items-center rounded-xl border p-2 text-center transition ${
                  active
                    ? "border-primary bg-primary text-white"
                    : count > 0
                      ? "border-emerald-200 bg-emerald-50/70 hover:border-primary"
                      : "border-slate-200 bg-slate-50 text-muted hover:border-slate-300"
                }`}
              >
                <span className="text-[10px] opacity-80">{d.weekday}</span>
                <span className="text-xs font-bold">{d.label}</span>
                <span className={`mt-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? "bg-white/20 text-white" : "bg-white text-slate-700"}`}>
                  {count} คน
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold">รายชื่อผู้มาสนามวันที่ {selectedDay}</h2>
        {selectedList.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">ไม่มีรายการเช็กชื่อในวันที่เลือก</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-muted">
                  <th className="py-2 pr-3">เวลา</th>
                  <th className="py-2 pr-3">ชื่อสมาชิก</th>
                  <th className="py-2 pr-3">รหัส</th>
                  <th className="py-2 pr-3">ประเภท / สิทธิ์</th>
                  <th className="py-2">กิจกรรม</th>
                </tr>
              </thead>
              <tbody>
                {selectedList.map((row) => (
                  <tr key={row.id} className="border-b border-slate-50">
                    <td className="py-2.5 pr-3 text-xs text-muted">{row.timeText}</td>
                    <td className="py-2.5 pr-3 font-medium">
                      {row.memberName} {row.nickname ? <span className="text-xs text-muted">({row.nickname})</span> : null}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-muted">{row.memberCode || "-"}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${row.isGoalkeeper ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>
                        {row.isGoalkeeper ? "ผู้รักษาประตู (ฟรี)" : row.status === "present" ? "มาเตะบอล" : row.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-xs text-muted">{row.eventTitle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
