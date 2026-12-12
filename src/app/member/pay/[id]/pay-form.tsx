"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import jsQR from "jsqr";
import { createClient } from "@/lib/supabase/client";

async function sha256(file: File) {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function readSlipQR(file: File): Promise<string | null> {
  const img = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  return jsQR(d.data, d.width, d.height)?.data ?? null;
}

type Props = { invoiceId: number; amount: number; baht: string; satang: string; payload: string };

export function PayForm({ invoiceId, amount, baht, satang, payload }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"qr" | "cash">("qr");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!file) return;
    setBusy(true); setMsg("");
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    const [hash, ref] = await Promise.all([sha256(file), readSlipQR(file).catch(() => null)]);
    const path = `${user!.id}/${invoiceId}-${Date.now()}.${file.name.split(".").pop()}`;
    const up = await sb.storage.from("slips").upload(path, file);
    if (up.error) { setBusy(false); return setMsg(up.error.message); }
    const { error } = await sb.from("payments").insert({
      invoice_id: invoiceId, method: "slip", amount, slip_url: path, slip_hash: hash, slip_ref: ref,
    });
    setBusy(false);
    if (error) return setMsg(error.code === "23505" ? "สลิปนี้เคยถูกใช้แล้ว ❌ กรุณาใช้สลิปใหม่" : error.message);
    router.refresh();
  }

  const tabCls = (t: string) => `flex-1 rounded-xl py-2 font-bold ${tab === t ? "bg-white text-primary shadow-sm" : "text-muted"}`;
  return (
    <>
      <div className="mb-4 flex gap-1 rounded-2xl bg-slate-100 p-1">
        <button className={tabCls("qr")} onClick={() => setTab("qr")}>สแกนจ่าย</button>
        <button className={tabCls("cash")} onClick={() => setTab("cash")}>เงินสด</button>
      </div>
      {tab === "qr" ? (
        <section className="rounded-3xl bg-white p-5 text-center shadow-sm">
          <p className="text-sm text-muted">ยอดที่ต้องโอน (โอนให้ตรงทุกสตางค์)</p>
          <p className="my-1 text-4xl font-bold">฿{baht}.<span className="text-secondary">{satang}</span></p>
          <div className="mx-auto my-4 w-fit rounded-2xl border-4 border-secondary p-3"><QRCodeSVG value={payload} size={200} /></div>
          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 p-4 text-muted hover:border-primary">
            {file ? `📎 ${file.name}` : "แตะเพื่อแนบสลิป"}
            <input type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {msg && <p className="mt-2 text-sm text-danger">{msg}</p>}
          <button onClick={submit} disabled={!file || busy} className="mt-4 h-12 w-full rounded-xl bg-primary font-bold text-white disabled:opacity-50">
            {busy ? "กำลังส่ง..." : "ส่งสลิป"}
          </button>
        </section>
      ) : (
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="font-bold">จ่ายเงินสดกับแอดมิน</p>
          <p className="mt-1 text-muted">แจ้งเลขบิลนี้กับแอดมินที่สนาม แอดมินจะกดยืนยันและออกใบเสร็จให้</p>
          <p className="mt-4 rounded-xl bg-accent-blue p-4 text-center text-2xl font-bold text-secondary">บิล #{invoiceId} · ฿{amount.toFixed(2)}</p>
        </section>
      )}
    </>
  );
}
