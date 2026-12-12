import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/roles";
import { MemberQR } from "@/app/member/member-qr";
import { PrintButton } from "./print-button";

export const instant = false;

export default async function PrintableMemberCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await requireRole(["owner", "finance", "coach"]);
  const { data: m } = await sb
    .from("profiles")
    .select("id, member_code, full_name, nickname, age_group, jersey_number")
    .eq("id", id)
    .single();
  if (!m) notFound();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col items-center px-6 py-8">
      <div className="mb-4 flex w-full items-center justify-between print:hidden">
        <Link href={`/admin/members/${m.id}`} className="text-sm font-bold text-secondary">← กลับ</Link>
        <PrintButton />
      </div>

      <div className="w-80 rounded-3xl border-2 border-primary bg-white p-6 text-center shadow-md">
        <p className="text-xs font-bold text-primary">คลองเรียน เอฟซี · บัตรสมาชิก</p>
        <h1 className="mt-1 text-xl font-bold text-ink">{m.full_name}</h1>
        {m.nickname && <p className="text-sm text-muted">({m.nickname})</p>}
        <p className="mt-1 text-xs font-bold text-secondary">
          {m.member_code || m.id.slice(0, 8)} · {m.age_group || "-"} {m.jersey_number ? `· #${m.jersey_number}` : ""}
        </p>
        <div className="mx-auto my-4 w-fit rounded-2xl border border-slate-200 p-3">
          <MemberQR value={m.id} />
        </div>
        <p className="text-xs text-muted">ยื่นบัตรนี้ให้โค้ชสแกนเข้าซ้อม</p>
      </div>
    </main>
  );
}
