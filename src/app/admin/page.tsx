import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { recordCash } from "./actions";
import { ReviewButtons } from "./review-buttons";

export const instant = false;

type Row = {
  id: number; amount: number; slip_url: string | null; slip_ref: string | null; created_at: string;
  invoices: { id: number; unique_amount: number; created_at: string; profiles: { full_name: string; bank_account_name: string | null } | null } | null;
};

function score(r: Row) {
  let s = 0;
  if (r.invoices && Number(r.amount) === Number(r.invoices.unique_amount)) s += 50;
  if (r.invoices && Math.abs(+new Date(r.created_at) - +new Date(r.invoices.created_at)) < 7 * 864e5) s += 20;
  if (r.slip_ref) s += 30;
  return s;
}

export default async function AdminPage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = await sb.from("profiles").select("role").eq("id", user!.id).single();
  if (!me || !["owner", "finance"].includes(me.role)) redirect("/member");

  const [{ data: rows }, { data: wallets }] = await Promise.all([
    sb.from("payments").select("id, amount, slip_url, slip_ref, created_at, invoices(id, unique_amount, created_at, profiles(full_name, bank_account_name))")
      .eq("status", "pending").order("created_at"),
    sb.from("wallets").select("id, name, balance").order("id"),
  ]);
  const queue = await Promise.all(((rows ?? []) as unknown as Row[]).map(async (r) => ({
    ...r, score: score(r),
    url: r.slip_url ? (await sb.storage.from("slips").createSignedUrl(r.slip_url, 600)).data?.signedUrl : null,
  })));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
      <h1 className="mb-4 text-2xl font-bold">หลังบ้าน · ตรวจสลิป</h1>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {wallets?.map((w) => (
          <div key={w.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm text-muted">{w.name}</p>
            <p className="text-xl font-bold text-secondary">฿{Number(w.balance).toLocaleString("th-TH", { minimumFractionDigits: 2 })}</p>
          </div>
        ))}
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-muted">รอตรวจ</p>
          <p className="text-xl font-bold text-warning">{queue.length} รายการ</p>
        </div>
      </div>

      <form action={recordCash} className="mb-6 flex gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <input name="invoice" type="number" required placeholder="เลขบิล (รับเงินสด)" className="flex-1 rounded-xl border border-slate-200 px-4" />
        <button className="rounded-xl bg-secondary px-5 py-2 font-bold text-white">💵 รับเงินสด</button>
      </form>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-sm text-muted">
            <tr><th className="p-3">สลิป</th><th>สมาชิก</th><th>บิล</th><th>ยอด</th><th>คะแนน</th><th className="text-right pr-3">ดำเนินการ</th></tr>
          </thead>
          <tbody>
            {queue.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted">ไม่มีสลิปรอตรวจ 🎉</td></tr>}
            {queue.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="p-3">{r.url ? <a href={r.url} target="_blank"><img src={r.url} alt="สลิป" className="h-16 w-12 rounded object-cover" /></a> : "-"}</td>
                <td><p className="font-medium">{r.invoices?.profiles?.full_name}</p><p className="text-xs text-muted">{r.invoices?.profiles?.bank_account_name}</p></td>
                <td>#{r.invoices?.id}</td>
                <td className="font-bold">฿{Number(r.amount).toFixed(2)}</td>
                <td><span className={`rounded-full px-3 py-1 text-xs font-bold ${r.score >= 80 ? "bg-accent-green text-primary-dark" : "bg-amber-100 text-amber-700"}`}>{r.score}%</span></td>
                <td className="pr-3"><ReviewButtons id={r.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
