import { requireRole } from "@/lib/auth/roles";
import { calculateAge } from "@/lib/age";
import { LineageBoard, type LineageMember } from "@/components/admin/lineage-board";

export const instant = false;

export default async function LineagePage() {
  const { sb } = await requireRole(["owner", "finance", "coach"]);
  const { data } = await sb
    .from("profiles")
    .select("id, member_code, full_name, nickname, birth_date, age_group, position, jersey_number, mentor_id, is_active")
    .eq("is_active", true)
    .order("full_name");

  const members: LineageMember[] = (data ?? []).map((m) => ({
    id: m.id,
    member_code: m.member_code,
    full_name: m.full_name,
    nickname: m.nickname,
    age: calculateAge(m.birth_date),
    age_group: m.age_group,
    position: m.position,
    jersey_number: m.jersey_number,
    mentor_id: m.mentor_id,
    is_active: m.is_active,
  }));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-6">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-ink">สายรหัส & ผังอายุ (พี่ดูแลน้อง)</h1>
        <p className="text-sm text-muted">เรียงตามช่วงอายุจากบนลงล่าง กดเลือกสมาชิกเพื่อดูพี่รหัส-น้องรหัส หรือจับคู่ดูแลกันได้ทันที</p>
      </div>
      <LineageBoard members={members} />
    </main>
  );
}
