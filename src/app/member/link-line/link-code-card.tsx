"use client";
import { useState, useTransition } from "react";
import { Copy, Check, RefreshCw, Unlink } from "lucide-react";
import { generateLinkCode, unlinkLine } from "./actions";

export function LinkCodeCard({
  linkedName,
  initialCode,
}: {
  linkedName: string | null;
  initialCode: string | null;
}) {
  const [code, setCode] = useState<string | null>(initialCode);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  if (linkedName !== null) {
    return (
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-accent-green text-2xl">✅</div>
        <h2 className="text-lg font-bold text-ink">เชื่อมต่อ LINE แล้ว</h2>
        <p className="mt-1 text-sm text-muted">บัญชี LINE: {linkedName || "เชื่อมต่อแล้ว"}</p>
        <button
          disabled={pending}
          onClick={() => start(() => unlinkLine())}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-bold text-danger hover:bg-red-100 disabled:opacity-50"
        >
          <Unlink className="h-4 w-4" />
          ยกเลิกการเชื่อมต่อ
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
      <h2 className="text-lg font-bold text-ink">เชื่อมต่อ LINE OA เพื่อรับแจ้งเตือน</h2>
      <p className="mt-1 text-sm text-muted">
        กดสร้างรหัส แล้วส่งรหัส 6 หลักเข้าไปในแชท LINE OA ของชมรม (ใช้ได้ภายใน 10 นาที)
      </p>

      {code ? (
        <div className="my-5 rounded-2xl bg-surface p-4">
          <p className="text-xs text-muted">รหัสผูกบัญชีของคุณ</p>
          <p className="mt-1 text-3xl font-bold tracking-widest text-secondary">{code}</p>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-ink shadow-sm"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "คัดลอกแล้ว" : "คัดลอกรหัส"}
          </button>
        </div>
      ) : (
        <div className="my-5 rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-muted">
          ยังไม่มีรหัสที่ใช้งานอยู่
        </div>
      )}

      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await generateLinkCode();
            setCode(res.code);
          })
        }
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-50"
      >
        <RefreshCw className="h-4 w-4" />
        {pending ? "กำลังสร้างรหัส..." : code ? "สร้างรหัสใหม่" : "สร้างรหัสผูก LINE"}
      </button>
    </div>
  );
}
