"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, GitFork, Layers, UserCheck, Users } from "lucide-react";
import { assignMentor } from "@/app/admin/lineage/actions";

export type LineageMember = {
  id: string;
  member_code: string | null;
  full_name: string;
  nickname: string | null;
  age: number | null;
  age_group: string | null;
  position: string | null;
  jersey_number: string | null;
  mentor_id: string | null;
  is_active: boolean;
};

const AGE_TIER_ORDER = ["มากกว่า 65", "65", "60", "55", "50", "45", "40", "35", "ต่ำกว่า 30", "ต่ำกว่า 20", "ไม่ระบุรุ่น"];

function tierRank(group: string | null) {
  if (!group) return AGE_TIER_ORDER.length - 1;
  const idx = AGE_TIER_ORDER.indexOf(group);
  return idx === -1 ? AGE_TIER_ORDER.length - 2 : idx;
}

export function LineageBoard({ members }: { members: LineageMember[] }) {
  const [tab, setTab] = useState<"pyramid" | "tree">("pyramid");
  const [selectedId, setSelectedId] = useState<string>(members[0]?.id ?? "");
  const [collapsedTiers, setCollapsedTiers] = useState<Record<string, boolean>>({});
  const [onlyNoMentor, setOnlyNoMentor] = useState(false);

  const byId = new Map(members.map((m) => [m.id, m]));
  const childrenMap = new Map<string, LineageMember[]>();
  for (const m of members) {
    if (m.mentor_id && byId.has(m.mentor_id)) {
      const list = childrenMap.get(m.mentor_id) ?? [];
      list.push(m);
      childrenMap.set(m.mentor_id, list);
    }
  }

  // เรียงตามอายุมาก -> น้อย (บนลงล่าง)
  const sorted = [...members].sort((a, b) => {
    const rDiff = tierRank(a.age_group) - tierRank(b.age_group);
    if (rDiff !== 0) return rDiff;
    return (b.age ?? -1) - (a.age ?? -1);
  });

  const filtered = onlyNoMentor ? sorted.filter((m) => !m.mentor_id) : sorted;

  // จัดกลุ่มเป็นชั้นผังอายุจากบนลงล่าง
  const tierGroups = new Map<string, LineageMember[]>();
  for (const t of AGE_TIER_ORDER) tierGroups.set(t, []);
  for (const m of filtered) {
    const key = m.age_group || "ไม่ระบุรุ่น";
    if (!tierGroups.has(key)) tierGroups.set(key, []);
    tierGroups.get(key)!.push(m);
  }

  // หัวสาย (คนที่ไม่มีพี่รหัส หรือพี่รหัสไม่อยู่ในระบบ)
  const roots = sorted.filter((m) => !m.mentor_id || !byId.has(m.mentor_id));
  const selected = byId.get(selectedId) ?? null;
  const selectedMentor = selected?.mentor_id ? byId.get(selected.mentor_id) ?? null : null;
  const selectedMentees = selected ? childrenMap.get(selected.id) ?? [] : [];

  function toggleTier(key: string) {
    setCollapsedTiers((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function renderTreeBranch(node: LineageMember, depth: number, visited: Set<string>): React.ReactNode {
    if (visited.has(node.id) || depth > 8) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(node.id);
    const kids = (childrenMap.get(node.id) ?? []).sort((a, b) => (b.age ?? -1) - (a.age ?? -1));
    const isSel = node.id === selectedId;

    return (
      <div key={node.id} className={depth > 0 ? "ml-5 border-l-2 border-primary/30 pl-4" : ""}>
        <button
          type="button"
          onClick={() => setSelectedId(node.id)}
          className={`mb-2 flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
            isSel ? "border-primary bg-accent-green/40 shadow-sm" : "border-slate-200 bg-white hover:border-secondary"
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-accent-blue px-2 py-0.5 text-xs font-bold text-secondary">
                {node.age_group || "ไม่ระบุ"}
              </span>
              <span className="font-bold text-ink">
                {node.full_name} {node.nickname ? `(${node.nickname})` : ""}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {node.age !== null ? `อายุ ${node.age} ปี` : "ไม่ระบุอายุ"} · {node.position || "-"} {node.jersey_number ? `#${node.jersey_number}` : ""}
            </p>
          </div>
          {kids.length > 0 && (
            <span className="rounded-full bg-accent-green px-2.5 py-0.5 text-xs font-bold text-primary-dark">
              ดูแล {kids.length} คน
            </span>
          )}
        </button>
        {kids.map((k) => renderTreeBranch(k, depth + 1, nextVisited))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-3 shadow-sm">
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab("pyramid")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold ${
                tab === "pyramid" ? "bg-white text-primary shadow-sm" : "text-muted"
              }`}
            >
              <Layers className="h-4 w-4" />
              ผังอายุ (บนลงล่าง)
            </button>
            <button
              type="button"
              onClick={() => setTab("tree")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold ${
                tab === "tree" ? "bg-white text-secondary shadow-sm" : "text-muted"
              }`}
            >
              <GitFork className="h-4 w-4" />
              ต้นไม้สายรหัส
            </button>
          </div>

          <label className="flex cursor-pointer items-center gap-2 px-2 text-xs font-bold text-ink">
            <input
              type="checkbox"
              checked={onlyNoMentor}
              onChange={(e) => setOnlyNoMentor(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>เฉพาะคนที่ยังไม่มีพี่รหัส ({members.filter((m) => !m.mentor_id).length})</span>
          </label>
        </div>

        {tab === "pyramid" ? (
          <div className="space-y-3">
            {[...tierGroups.entries()].map(([tier, list]) => {
              if (list.length === 0) return null;
              const collapsed = !!collapsedTiers[tier];
              return (
                <div key={tier} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                  <button
                    type="button"
                    onClick={() => toggleTier(tier)}
                    className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-left hover:bg-slate-100"
                  >
                    <div className="flex items-center gap-2">
                      {collapsed ? <ChevronRight className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
                      <span className="rounded-lg bg-secondary px-2.5 py-0.5 text-xs font-bold text-white">{tier}</span>
                      <span className="text-sm font-bold text-ink">{list.length} คน</span>
                    </div>
                    <span className="text-xs text-muted">กดเพื่อ{collapsed ? "ขยาย" : "ย่อ"}</span>
                  </button>
                  {!collapsed && (
                    <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                      {list.map((m) => {
                        const mentor = m.mentor_id ? byId.get(m.mentor_id) : null;
                        const kidsCount = (childrenMap.get(m.id) ?? []).length;
                        const isSel = m.id === selectedId;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedId(m.id)}
                            className={`rounded-xl border p-3 text-left transition ${
                              isSel ? "border-primary bg-accent-green/40" : "border-slate-200 hover:border-secondary"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-ink">
                                {m.full_name} {m.nickname ? `(${m.nickname})` : ""}
                              </span>
                              {m.age !== null && (
                                <span className="text-xs font-bold text-secondary">{m.age} ปี</span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-muted">
                              พี่รหัส: {mentor ? `${mentor.full_name} (${mentor.age_group ?? "-"})` : "ยังไม่มี"}
                            </p>
                            {kidsCount > 0 && (
                              <p className="mt-0.5 text-xs font-bold text-primary-dark">ดูแลน้อง {kidsCount} คน</p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm">
            {roots.length === 0 && <p className="text-center text-sm text-muted">ยังไม่มีข้อมูลสมาชิก</p>}
            {roots.map((r) => renderTreeBranch(r, 0, new Set()))}
          </div>
        )}
      </div>

      {/* แผงรายละเอียด & จับคู่สายรหัส */}
      <aside className="h-fit rounded-2xl bg-white p-5 shadow-sm lg:sticky lg:top-6">
        {selected ? (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-accent-blue px-2.5 py-0.5 text-xs font-bold text-secondary">
                  {selected.age_group || "ไม่ระบุรุ่น"}
                </span>
                <Link href={`/admin/members/${selected.id}`} className="text-xs font-bold text-secondary hover:underline">
                  แก้ไขข้อมูล →
                </Link>
              </div>
              <h2 className="mt-2 text-lg font-bold text-ink">
                {selected.full_name} {selected.nickname ? `(${selected.nickname})` : ""}
              </h2>
              <p className="text-xs text-muted">
                {selected.age !== null ? `อายุ ${selected.age} ปี` : "ไม่ระบุอายุ"} · {selected.position || "-"} {selected.jersey_number ? `#${selected.jersey_number}` : ""}
              </p>
            </div>

            <div className="rounded-xl bg-surface p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-muted">
                <UserCheck className="h-4 w-4 text-secondary" />
                พี่รหัสที่ดูแลอยู่
              </p>
              {selectedMentor ? (
                <button
                  type="button"
                  onClick={() => setSelectedId(selectedMentor.id)}
                  className="mt-1 text-sm font-bold text-secondary hover:underline"
                >
                  {selectedMentor.full_name} ({selectedMentor.age_group ?? "-"}
                  {selectedMentor.age !== null ? `, ${selectedMentor.age} ปี` : ""})
                </button>
              ) : (
                <p className="mt-1 text-sm text-muted">ยังไม่มีพี่รหัส</p>
              )}
            </div>

            <div className="rounded-xl bg-surface p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-muted">
                <Users className="h-4 w-4 text-primary" />
                น้องรหัสที่ดูแล ({selectedMentees.length})
              </p>
              {selectedMentees.length === 0 ? (
                <p className="mt-1 text-sm text-muted">ยังไม่มีน้องรหัส</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {selectedMentees.map((k) => (
                    <li key={k.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(k.id)}
                        className="text-sm font-medium text-primary-dark hover:underline"
                      >
                        • {k.full_name} ({k.age_group ?? "-"}{k.age !== null ? `, ${k.age} ปี` : ""})
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <form action={assignMentor} className="space-y-2 border-t border-slate-100 pt-3">
              <input type="hidden" name="memberId" value={selected.id} />
              <label className="block text-xs font-bold text-ink">กำหนด / เปลี่ยนพี่รหัสให้คนนี้</label>
              <select
                name="mentorId"
                key={selected.id}
                defaultValue={selected.mentor_id ?? ""}
                className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="">-- ไม่มีพี่รหัส (เป็นหัวสาย) --</option>
                {sorted
                  .filter((m) => m.id !== selected.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      [{m.age_group ?? "-"}] {m.full_name} {m.age !== null ? `(${m.age} ปี)` : ""}
                    </option>
                  ))}
              </select>
              <button className="min-h-10 w-full rounded-xl bg-primary text-sm font-bold text-white hover:bg-primary-dark">
                บันทึกสายรหัส
              </button>
            </form>
          </div>
        ) : (
          <p className="text-center text-sm text-muted">เลือกสมาชิกทางซ้ายเพื่อดูหรือจับคู่สายรหัส</p>
        )}
      </aside>
    </div>
  );
}
