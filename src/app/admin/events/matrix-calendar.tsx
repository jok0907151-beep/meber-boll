"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { EventItem } from "./events-manager";

const MATRIX_ROWS = [
  { key: "daily_or_monthly", label: "เตะบอลประจำวัน (จ–ศ)", sub: "รายวัน / เหมาเดือน", color: "bg-emerald-500 text-white" },
  { key: "match", label: "แข่งขัน / อุ่นเครื่อง", sub: "50/50 หรือ 90/10", color: "bg-blue-600 text-white" },
  { key: "shirt_copay", label: "กิจกรรมชมรม / ทำเสื้อ", sub: "ไซส์เสื้อ / สปอนเซอร์", color: "bg-amber-400 text-slate-950" },
  { key: "club_event", label: "งานฟรี / ทัวร์นาเมนต์", sub: "งบชมรม / อนุมัติ 3 คน", color: "bg-indigo-600 text-white" },
] as const;

function classifyRow(ev: EventItem): (typeof MATRIX_ROWS)[number]["key"] {
  if (ev.billing_mode === "shirt_copay") return "shirt_copay";
  if (ev.billing_mode === "free_club_budget" || ev.billing_mode === "club_tournament") return "club_event";
  if (ev.type === "match") return "match";
  return "daily_or_monthly";
}

function toBangkokDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

function toBangkokTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" });
}

function formatCellFee(ev: EventItem) {
  if (ev.is_cancelled || ev.title.startsWith("[ยกเลิกฟรี]")) return "ปิด/ยกเลิก";
  if (ev.billing_mode === "free_club_budget" || ev.billing_mode === "club_tournament") return "ฟรี";
  if (ev.billing_mode === "shirt_copay") return `฿${ev.member_fee}+${ev.club_subsidy_per_person}`;
  return ev.member_fee > 0 ? `฿${ev.member_fee}` : "ฟรี";
}

export function MatrixCalendar({
  events,
  todayKey,
  onSelectEmpty,
  onSelectEvent,
}: {
  events: EventItem[];
  todayKey: string;
  onSelectEmpty: (dateKey: string, rowKey: string) => void;
  onSelectEvent: (ev: EventItem) => void;
}) {
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [offsetDays, setOffsetDays] = useState(-2);
  const [rowFilter, setRowFilter] = useState<string>("all");

  const dates = useMemo(() => {
    const base = new Date(`${todayKey}T12:00:00+07:00`).getTime();
    return Array.from({ length: range }, (_, idx) => {
      const d = new Date(base + (offsetDays + idx) * 86400000);
      const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
      const dayNum = d.toLocaleDateString("th-TH", { day: "numeric", timeZone: "Asia/Bangkok" });
      const monthShort = d.toLocaleDateString("th-TH", { month: "short", timeZone: "Asia/Bangkok" });
      const weekdayShort = d.toLocaleDateString("th-TH", { weekday: "short", timeZone: "Asia/Bangkok" });
      const dow = new Date(`${key}T12:00:00+07:00`).getDay();
      return { key, dayNum, monthShort, weekdayShort, isWeekend: dow === 0 || dow === 6, isToday: key === todayKey };
    });
  }, [todayKey, range, offsetDays]);

  const cellMap = useMemo(() => {
    const map = new Map<string, EventItem[]>();
    for (const ev of events) {
      const k = `${classifyRow(ev)}__${toBangkokDate(ev.start_at)}`;
      const list = map.get(k) ?? [];
      list.push(ev);
      map.set(k, list);
    }
    return map;
  }, [events]);

  const visibleRows = rowFilter === "all" ? MATRIX_ROWS : MATRIX_ROWS.filter((r) => r.key === rowFilter);

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOffsetDays((v) => v - 7)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 hover:bg-slate-50"
            aria-label="สัปดาห์ก่อนหน้า"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setOffsetDays(-2)}
            className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-bold hover:bg-slate-50"
          >
            วันนี้
          </button>
          <button
            type="button"
            onClick={() => setOffsetDays((v) => v + 7)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 hover:bg-slate-50"
            aria-label="สัปดาห์ถัดไป"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={rowFilter}
            onChange={(e) => setRowFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
          >
            <option value="all">ทุกประเภทกิจกรรม</option>
            {MATRIX_ROWS.map((r) => (
              <option key={r.key} value={r.key}>{r.label}</option>
            ))}
          </select>
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
            {([7, 14, 30] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-lg px-2.5 py-1 transition ${range === r ? "bg-slate-900 text-white" : "text-slate-600"}`}
              >
                {r} วัน
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Horizontal Tape-Chart Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse table-fixed" style={{ minWidth: `${176 + range * 86}px` }}>
          <thead>
            <tr>
              <th className="sticky left-0 z-20 w-44 border-b border-r border-slate-800 bg-slate-900 px-3 py-2.5 text-left text-xs font-bold text-white">
                ประเภท / รอบกิจกรรม
              </th>
              {dates.map((d) => (
                <th
                  key={d.key}
                  className={`w-[86px] border-b border-r border-slate-200 px-1 py-2 text-center ${
                    d.isToday ? "bg-blue-50" : d.isWeekend ? "bg-rose-50/60" : "bg-white"
                  }`}
                >
                  <div
                    className={`mx-auto inline-flex min-w-8 flex-col items-center rounded-lg px-1.5 py-0.5 ${
                      d.isToday ? "bg-blue-600 text-white" : d.isWeekend ? "text-rose-600" : "text-slate-900"
                    }`}
                  >
                    <span className="text-sm font-bold leading-tight">{d.dayNum}</span>
                    <span className="text-[10px] font-medium leading-tight opacity-85">
                      {d.weekdayShort} {d.monthShort}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.key}>
                <td className="sticky left-0 z-10 border-b border-r border-slate-800 bg-slate-900 px-3 py-3 align-middle text-white">
                  <p className="text-xs font-bold leading-snug">{row.label}</p>
                  <p className="text-[10px] text-slate-300">{row.sub}</p>
                </td>
                {dates.map((d) => {
                  const list = cellMap.get(`${row.key}__${d.key}`) ?? [];
                  return (
                    <td
                      key={d.key}
                      className={`h-24 border-b border-r border-slate-200 p-1 align-top ${
                        list.length === 0 ? "bg-emerald-50/35 hover:bg-emerald-50/80" : "bg-white"
                      }`}
                    >
                      {list.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => onSelectEmpty(d.key, row.key)}
                          className="flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium text-emerald-700/70 transition hover:bg-emerald-100/60 hover:text-emerald-900"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>เปิด</span>
                        </button>
                      ) : (
                        <div className="flex h-full flex-col gap-1">
                          {list.map((ev) => {
                            const canceled = ev.is_cancelled || ev.title.startsWith("[ยกเลิกฟรี]");
                            const blockCls = canceled
                              ? "bg-rose-200 text-rose-900 line-through"
                              : row.color;
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => onSelectEvent(ev)}
                                className={`flex w-full flex-1 flex-col justify-between rounded-lg p-1.5 text-left shadow-xs transition hover:opacity-90 ${blockCls}`}
                              >
                                <div className="flex items-center justify-between gap-1 text-[9px] font-bold opacity-95">
                                  <span>{toBangkokTime(ev.start_at)}</span>
                                  <span>{ev.attendanceCount} คน</span>
                                </div>
                                <p className="truncate text-[10px] font-bold leading-tight">{ev.title}</p>
                                <p className="text-[10px] font-bold opacity-95">{formatCellFee(ev)}</p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom Legend Bar (Hotel Style) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-medium text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-emerald-200 bg-emerald-50" /> ว่าง (แตะเพื่อเปิด)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-500" /> เตะประจำวัน (จ–ศ)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-blue-600" /> แข่งขัน
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-400" /> ทำเสื้อ / กิจกรรมชมรม
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-indigo-600" /> งานฟรี / งบชมรม
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-rose-200" /> ยกเลิกฟรี / ปิด
        </span>
      </div>
    </section>
  );
}
