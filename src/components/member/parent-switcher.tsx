"use client";
import { useRouter } from "next/navigation";

type MemberOpt = { id: string; full_name: string; age_group?: string | null };

export function ParentSwitcher({
  options,
  activeId,
}: {
  options: MemberOpt[];
  activeId: string;
}) {
  const router = useRouter();
  if (options.length <= 1) return null;

  return (
    <div className="mx-5 mt-3 flex items-center gap-2 rounded-2xl bg-white p-2 shadow-sm">
      <span className="pl-2 text-xs font-bold text-muted">กำลังดู:</span>
      <select
        value={activeId}
        onChange={async (e) => {
          await fetch("/api/member/switch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ memberId: e.target.value }),
          });
          router.refresh();
        }}
        className="min-h-9 flex-1 rounded-xl bg-surface px-3 text-sm font-bold text-ink"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.full_name || "สมาชิก"} {o.age_group ? `(${o.age_group})` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
