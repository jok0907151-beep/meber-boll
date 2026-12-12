"use client";
import { useTransition } from "react";
import { approve, reject } from "./actions";

export function ReviewButtons({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex justify-end gap-2">
      <button disabled={pending} onClick={() => start(() => approve(id))} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50">ยืนยัน</button>
      <button disabled={pending} onClick={() => { const r = prompt("เหตุผลที่ปฏิเสธ"); if (r) start(() => reject(id, r)); }} className="rounded-lg bg-red-50 px-3 py-1.5 text-sm font-bold text-danger disabled:opacity-50">ปฏิเสธ</button>
    </div>
  );
}
