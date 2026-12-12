"use client";
import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { createTransaction } from "@/app/admin/finance/actions";

type Wallet = { id: number; name: string };
type Category = { id: number; name: string; type: string };

export function TransactionFormDialog({ wallets, categories }: { wallets: Wallet[]; categories: Category[] }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"income" | "expense">("expense");
  const filteredCats = categories.filter((c) => c.type === type);
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? 0);
  const [categoryId, setCategoryId] = useState(filteredCats[0]?.id ?? 0);
  const [amount, setAmount] = useState("");
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  function onTypeChange(next: "income" | "expense") {
    setType(next);
    const first = categories.find((c) => c.type === next);
    if (first) setCategoryId(first.id);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    start(async () => {
      try {
        let receiptUrl: string | null = null;
        if (file) {
          if (file.size > 5 * 1024 * 1024) throw new Error("ไฟล์ใบเสร็จต้องไม่เกิน 5MB");
          const sb = createClient();
          const now = new Date();
          const ext = file.name.split(".").pop() || "jpg";
          const path = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${ext}`;
          const up = await sb.storage.from("receipts").upload(path, file);
          if (up.error) throw new Error(up.error.message);
          receiptUrl = path;
        }
        await createTransaction({
          walletId,
          type,
          categoryId,
          amount: Number(amount),
          note,
          receiptUrl,
          occurredAt,
        });
        setOpen(false);
        setAmount("");
        setNote("");
        setFile(null);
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
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-dark"
      >
        <Plus className="h-4 w-4" />
        บันทึกรายรับ / รายจ่าย
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">บันทึกรายรับ / รายจ่าย</h2>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-muted hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => onTypeChange("expense")}
                  className={`rounded-lg py-2 text-sm font-bold ${type === "expense" ? "bg-white text-danger shadow-sm" : "text-muted"}`}
                >
                  รายจ่าย
                </button>
                <button
                  type="button"
                  onClick={() => onTypeChange("income")}
                  className={`rounded-lg py-2 text-sm font-bold ${type === "income" ? "bg-white text-primary shadow-sm" : "text-muted"}`}
                >
                  รายรับ
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">หมวดหมู่</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  >
                    {filteredCats.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">กระเป๋าเงิน</label>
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
                  <label className="mb-1 block text-xs font-bold text-muted">วันที่เกิดรายการ</label>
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
                  placeholder="รายละเอียดเพิ่มเติม"
                  className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">แนบใบเสร็จ (รูปภาพ หรือ PDF ≤ 5MB)</label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="w-full text-sm text-muted"
                />
              </div>
              {err && <p className="text-sm text-danger">{err}</p>}
              <button
                disabled={pending}
                className="min-h-11 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-50"
              >
                {pending ? "กำลังบันทึก..." : "บันทึกรายการ"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
