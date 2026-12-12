"use client";
import { useState, useTransition } from "react";
import { submitCashClose } from "@/app/admin/finance/cash-close/actions";
import { formatTHB } from "@/lib/format";

type CashWallet = { id: number; name: string; balance: number };

export function CashCloseForm({ wallets }: { wallets: CashWallet[] }) {
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? 0);
  const [closeDate, setCloseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [actual, setActual] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [pending, start] = useTransition();

  const currentWallet = wallets.find((w) => w.id === walletId);
  const expected = Number(currentWallet?.balance ?? 0);
  const actualNum = actual === "" ? null : Number(actual);
  const diff = actualNum !== null ? actualNum - expected : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (actualNum === null) return;
    setErr("");
    setOk("");
    start(async () => {
      try {
        await submitCashClose({ walletId, closeDate, actualCash: actualNum, note });
        setOk("บันทึกปิดยอดเงินสดเรียบร้อย ✅");
        setActual("");
        setNote("");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      }
    });
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-bold">นับเงินสดจริงเทียบยอดระบบ</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">กระเป๋าเงินสด</label>
          <select
            value={walletId}
            onChange={(e) => setWalletId(Number(e.target.value))}
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">วันที่ปิดยอด</label>
          <input
            type="date"
            required
            value={closeDate}
            onChange={(e) => setCloseDate(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
        </div>
        <div className="rounded-xl bg-surface p-3">
          <p className="text-xs text-muted">ยอดตามระบบปัจจุบัน</p>
          <p className="text-xl font-bold text-secondary">{formatTHB(expected)}</p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">ยอดเงินสดที่นับได้จริง (บาท)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            required
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            placeholder="0.00"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
          />
        </div>
      </div>

      {diff !== null && (
        <div className={`mt-4 rounded-xl p-3 text-sm font-bold ${
          diff === 0 ? "bg-accent-green text-primary-dark" : "bg-amber-100 text-amber-800"
        }`}>
          ส่วนต่าง (นับจริง - ระบบ): {diff > 0 ? "+" : ""}{formatTHB(diff)}
          {diff === 0 ? " (ยอดตรงเป๊ะ)" : diff < 0 ? " (เงินขาด)" : " (เงินเกิน)"}
        </div>
      )}

      <div className="mt-4">
        <label className="mb-1 block text-xs font-bold text-muted">หมายเหตุ</label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="ระบุเหตุผลกรณีมีส่วนต่าง (ถ้ามี)"
          className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
        />
      </div>

      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
      {ok && <p className="mt-3 text-sm font-bold text-primary-dark">{ok}</p>}

      <button
        disabled={pending || wallets.length === 0}
        className="mt-4 min-h-11 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-50"
      >
        {pending ? "กำลังบันทึก..." : "ยืนยันปิดยอดประจำวัน"}
      </button>
    </form>
  );
}
