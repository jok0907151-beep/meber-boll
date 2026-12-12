"use client";
import { useState } from "react";
import { X } from "lucide-react";

export function AuditDiffDialog({
  id,
  action,
  before,
  after,
}: {
  id: number;
  action: string;
  before: unknown;
  after: unknown;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-secondary hover:bg-slate-50"
      >
        ดู Diff
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-left">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-ink">รายละเอียด Audit #{id} ({action})</h3>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-muted hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-bold text-muted">Before</p>
                <pre className="max-h-64 overflow-auto rounded-xl bg-slate-50 p-3 text-xs text-ink">
                  {before ? JSON.stringify(before, null, 2) : "-"}
                </pre>
              </div>
              <div>
                <p className="mb-1 text-xs font-bold text-primary-dark">After</p>
                <pre className="max-h-64 overflow-auto rounded-xl bg-accent-green/30 p-3 text-xs text-ink">
                  {after ? JSON.stringify(after, null, 2) : "-"}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
