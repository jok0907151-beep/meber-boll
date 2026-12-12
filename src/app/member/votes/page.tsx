"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Vote = {
  id: string;
  type: "president" | "meeting_call";
  title: string;
  description: string | null;
  options: string[];
  status: string;
  threshold_pct: number;
};

type Ballot = { vote_id: string; voter_id: string; choice: string };

export default function MemberVotesPage() {
  const [votes, setVotes] = useState<Vote[]>([]);
  const [ballots, setBallots] = useState<Ballot[]>([]);
  const [totalMembers, setTotalMembers] = useState(1);
  const [userId, setUserId] = useState<string | null>(null);

  async function load() {
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    setUserId(user?.id ?? null);
    const [{ data: v }, { data: b }, { count }] = await Promise.all([
      sb.from("club_votes").select("*").order("created_at", { ascending: false }),
      sb.from("club_vote_ballots").select("vote_id, voter_id, choice"),
      sb.from("profiles").select("*", { count: "exact", head: true }),
    ]);
    setVotes((v as Vote[]) ?? []);
    setBallots((b as Ballot[]) ?? []);
    setTotalMembers(Math.max(1, count ?? 1));
  }

  useEffect(() => { load(); }, []);

  async function cast(voteId: string, choice: string) {
    if (!userId) return;
    const sb = createClient();
    await sb.from("club_vote_ballots").insert({ vote_id: voteId, voter_id: userId, choice });
    load();
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-bold">โหวตเลือกประธาน & เรียกประชุม</h1>
      {votes.map((v) => {
        const vBallots = ballots.filter((b) => b.vote_id === v.id);
        const myBallot = vBallots.find((b) => b.voter_id === userId);
        const agreeCount = vBallots.filter((b) => b.choice === "เห็นด้วย").length;
        const pct = Math.round((agreeCount / totalMembers) * 100);
        return (
          <div key={v.id} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold">
                {v.type === "president" ? "เลือกประธานชมรม" : `เรียกประชุม (เกณฑ์ >${v.threshold_pct}%)`}
              </span>
              <h2 className="mt-1 font-bold">{v.title}</h2>
              {v.description && <p className="text-xs text-muted">{v.description}</p>}
            </div>
            {v.type === "meeting_call" && (
              <p className="text-xs font-bold text-primary">
                เห็นด้วย {agreeCount}/{totalMembers} คน ({pct}%) {pct > v.threshold_pct ? "✓ ผ่านเกณฑ์เรียกประชุม" : "· รอเสียงเกิน 60%"}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {(v.options ?? []).map((opt) => (
                <button
                  key={opt}
                  disabled={!!myBallot || v.status !== "open"}
                  onClick={() => cast(v.id, opt)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold ${
                    myBallot?.choice === opt ? "bg-primary text-white" : "bg-slate-100 text-slate-800 disabled:opacity-50"
                  }`}
                >
                  {opt} ({vBallots.filter((b) => b.choice === opt).length})
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {votes.length === 0 && <p className="text-sm text-muted">ยังไม่มีรายการโหวตที่เปิดอยู่</p>}
    </div>
  );
}
