import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { promptpayPayload } from "@/lib/promptpay";
import { PayForm } from "./pay-form";

export const instant = false;

export default async function PayPage({ params }: PageProps<"/member/pay/[id]">) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: inv }, { data: pp }, { data: pending }] = await Promise.all([
    sb.from("invoices").select("id, unique_amount, status, packages(name)").eq("id", Number(id)).single(),
    sb.from("settings").select("value").eq("key", "promptpay_id").single(),
    sb.from("payments").select("id").eq("invoice_id", Number(id)).eq("status", "pending").maybeSingle(),
  ]);
  if (!inv) notFound();
  const amount = Number(inv.unique_amount);
  const [baht, satang] = amount.toFixed(2).split(".");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <h1 className="text-xl font-bold">ชำระค่าสมาชิก</h1>
      <p className="mb-4 text-muted">{(inv.packages as { name?: string } | null)?.name}</p>
      {inv.status === "paid" ? (
        <p className="rounded-2xl bg-accent-green p-4 font-bold text-primary-dark">บิลนี้ชำระแล้ว ✅</p>
      ) : inv.status === "void" ? (
        <p className="rounded-2xl bg-slate-100 p-4 font-bold text-muted">บิลนี้ถูกยกเลิกแล้ว</p>
      ) : pending ? (
        <p className="rounded-2xl bg-amber-50 p-4 font-bold text-amber-700">ส่งสลิปแล้ว รอแอดมินตรวจสอบ ⏳</p>
      ) : (
        <PayForm invoiceId={inv.id} amount={amount} baht={baht} satang={satang} payload={promptpayPayload(String(pp?.value ?? ""), amount)} />
      )}
    </main>
  );
}
