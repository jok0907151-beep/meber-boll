"use client";
import { useState, useTransition } from "react";
import { ArrowLeftRight, X } from "lucide-react";
import { transferBetweenWallets } from "@/app/admin/finance/actions";

type Wallet = { id: number; name: string; balance: number };

export function TransferDialog({ wallets }: { wallets: Wallet[] }) {
  const [open, setOpen] = useState(false);
  const [fromId, setFromId] = useState(wallets[0]?.id ?? 0);
  const [toId, setToId] = useState(wallets[1]?.id ?? wallets[0]?.id ?? 0);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    start(async () => {
      try {
        await transferBetweenWallets({
          fromId,
          toId,
          amount: Number(amount),
          note,
          occurredAt,
        });
        setOpen(false);
        setAmount("");
        setNote("");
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
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50"
      >
        <ArrowLeftRight className="h-4 w-4 text-secondary" />
        โอนเงินระหว่างกระเป๋า
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">โอนเงินระหว่างกระเป๋า</h2>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-muted hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">จากกระเป๋า</label>
                <select
                  value={fromId}
                  onChange={(e) => setFromId(Number(e.target.value))}
                  className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>{w.name} (฿{Number(w.balance).toLocaleString("th-TH")})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">ไปยังกระเป๋า</label>
                <select
                  value={toId}
                  onChange={(e) => setToId(Number(e.target.value))}
                  className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">จำนวนเงิน (บาท)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">วันที่</label>
                  <input
                    type="date"
                    required
                    value={occurredAt}
                    onChange={(e) => setOccurredAt(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">หมายเหตุ</label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น นำเงินสดเข้าบัญชีธนาคาร"
                  className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              {err && <p className="text-sm text-danger">{err}</p>}
              <button
                disabled={pending}
                className="min-h-11 w-full rounded-xl bg-secondary font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                {pending ? "กำลังโอน..." : "ยืนยันการโอน"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
