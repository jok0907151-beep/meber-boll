"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type InventoryItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  condition_status: "usable" | "expired" | "destroyed" | "write_off";
  notes: string | null;
};

const STATUS_LABELS: Record<InventoryItem["condition_status"], string> = {
  usable: "หมุนเวียนใช้ได้",
  expired: "หมดอายุ",
  destroyed: "ทำลาย",
  write_off: "แจ้งลด/สูญหาย",
};

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("ลูกบอล");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function load() {
    const sb = createClient();
    const { data, error } = await sb.from("club_inventory").select("*").order("updated_at", { ascending: false });
    if (error) setErr(`ไม่สามารถโหลดคลังอุปกรณ์ได้ (${error.message}) — กรุณารันไฟล์ SQL 0018_production_ready_fix.sql ใน Supabase`);
    else setErr("");
    setItems((data as InventoryItem[]) ?? []);
  }

  useEffect(() => { load(); }, []);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    const { data: inserted, error } = await sb
      .from("club_inventory")
      .insert({ name: name.trim(), category, quantity, condition_status: "usable", notes: notes || null, updated_by: user?.id ?? null })
      .select("id")
      .single();
    if (error) {
      setErr(`บันทึกไม่สำเร็จ: ${error.message}`);
      setBusy(false);
      return;
    }
    if (inserted) {
      await sb.from("inventory_logs").insert({ item_id: inserted.id, action: "add", qty_delta: quantity, reason: "เพิ่มรายการใหม่", actor_id: user?.id ?? null });
    }
    setName(""); setQuantity(1); setNotes(""); setBusy(false);
    load();
  }

  async function updateStatus(item: InventoryItem, status: InventoryItem["condition_status"], delta = 0) {
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    const nextQty = Math.max(0, item.quantity + delta);
    await sb.from("club_inventory").update({ condition_status: status, quantity: nextQty, updated_by: user?.id ?? null, updated_at: new Date().toISOString() }).eq("id", item.id);
    await sb.from("inventory_logs").insert({
      item_id: item.id,
      action: status === "write_off" ? "write_off" : status === "destroyed" ? "destroy" : status === "expired" ? "expire" : "return",
      qty_delta: delta,
      reason: `เปลี่ยนสถานะเป็น ${STATUS_LABELS[status]}`,
      actor_id: user?.id ?? null,
    });
    load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-xl font-bold">คลังอุปกรณ์ชมรม (Inventory)</h1>
      {err && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-bold text-danger">{err}</p>}
      <form onSubmit={addItem} className="grid grid-cols-1 gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-4">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่ออุปกรณ์ (เช่น ลูกบอล, เตาแก๊ส)" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
          <option value="ลูกบอล">ลูกบอล</option>
          <option value="เตาแก๊ส">เตาแก๊ส</option>
          <option value="เสื้อทีม">เสื้อทีม</option>
          <option value="กรวย/อุปกรณ์ซ้อม">กรวย/อุปกรณ์ซ้อม</option>
          <option value="อื่นๆ">อื่นๆ</option>
        </select>
        <input type="number" min={0} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <button disabled={busy} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
          {busy ? "กำลังบันทึก..." : "+ เพิ่มอุปกรณ์"}
        </button>
      </form>

      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <p className="font-bold">{item.name} <span className="text-xs text-muted">({item.category})</span></p>
              <p className="text-xs text-muted">คงเหลือ: <strong className="text-slate-900">{item.quantity}</strong> · สถานะ: <strong>{STATUS_LABELS[item.condition_status]}</strong></p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => updateStatus(item, "usable", 1)} className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">+1 ใช้ได้</button>
              <button onClick={() => updateStatus(item, "write_off", -1)} className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">แจ้งลด (-1)</button>
              <button onClick={() => updateStatus(item, "expired", 0)} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">หมดอายุ</button>
              <button onClick={() => updateStatus(item, "destroyed", 0)} className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">ทำลาย</button>
            </div>
          </div>
        ))}
        {items.length === 0 && <p className="text-sm text-muted">ยังไม่มีรายการอุปกรณ์ในระบบ</p>}
      </div>
    </div>
  );
}
