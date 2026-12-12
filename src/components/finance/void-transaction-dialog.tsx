"use client";
import { useState, useTransition } from "react";
import { voidTransaction } from "@/app/admin/finance/actions";

export function VoidTransactionDialog({ txId }: { txId: number }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    start(async () => {
      try {
        await voidTransaction(txId, reason);
        setOpen(false);
        setReason("");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-danger hover:bg-red-100"
      >
        Void
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-left">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-ink">ยืนยันยกเลิกรายการ #{txId}</h3>
            <p className="mt-1 text-xs text-muted">ยอดเงินในกระเป๋าจะถูกปรับคืนอัตโนมัติและไม่สามารถกู้คืนได้</p>
            <form onSubmit={submit} className="mt-3 space-y-3">
              <input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="เหตุผลในการยกเลิก (บังคับ)"
                className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
              {err && <p className="text-xs text-danger">{err}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-ink"
                >
                  ปิด
                </button>
                <button
                  disabled={pending}
                  className="rounded-xl bg-danger px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                >
                  {pending ? "กำลังยกเลิก..." : "ยืนยัน Void"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
