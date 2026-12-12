import Link from "next/link";
import { requireRole } from "@/lib/auth/roles";
import { MemberForm } from "@/components/admin/member-form";
import { createMemberAdmin } from "../actions";

export const instant = false;

export default async function NewMemberPage() {
  const { sb } = await requireRole(["owner", "finance"]);
  const [{ data: ageRow }, { data: packages }] = await Promise.all([
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
    sb.from("packages").select("id, name, price, duration_days").eq("active", true).order("id"),
  ]);

  const ageGroups: string[] = Array.isArray(ageRow?.value)
    ? ageRow.value
    : ["U8", "U10", "U12", "U14", "U16", "U18", "Open", "Veteran"];

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-6">
      <Link href="/admin/members" className="mb-3 inline-block text-sm font-bold text-secondary hover:underline">
        ← กลับรายชื่อสมาชิก
      </Link>
      <MemberForm
        mode="create"
        ageGroups={ageGroups}
        packages={(packages ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          price: Number(p.price),
          duration_days: p.duration_days,
        }))}
        action={createMemberAdmin}
      />
    </main>
  );
}
